// modelhub-cli bridge to the Filecoin Onchain Cloud Synapse SDK.
//
// Run by `modelhub filecoin upload --send` as `node --input-type=module -e <this file>`
// with the working directory set to a folder where `@filoz/synapse-sdk` and `viem`
// are installed. Reads one JSON job on stdin; writes progress lines to stderr and one
// JSON result on stdout. Holds no key: the account is a bare address, so viem asks the
// --rpc-url endpoint's wallet to sign (eth_sendTransaction, eth_signTypedData_v4).
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { Synapse } from '@filoz/synapse-sdk'
import { calibration, mainnet } from '@filoz/synapse-core/chains'
import { http, createPublicClient } from 'viem'

const CHAINS = { calibration, mainnet }
let secret = ''

function out(value) {
  process.stdout.write(JSON.stringify(value, (_, v) => (typeof v === 'bigint' ? v.toString() : v)) + '\n')
}

function note(message) {
  process.stderr.write(message + '\n')
}

async function readJob() {
  const chunks = []
  for await (const chunk of process.stdin) chunks.push(chunk)
  return JSON.parse(Buffer.concat(chunks).toString('utf8'))
}

function describe(error, secret) {
  let text = error instanceof Error ? error.message : String(error)
  let cause = error instanceof Error ? error.cause : undefined
  for (let depth = 0; cause != null && depth < 3; depth += 1) {
    text += ' <- ' + (cause instanceof Error ? cause.message : String(cause))
    cause = cause instanceof Error ? cause.cause : undefined
  }
  if (secret) text = text.split(secret).join('<rpc-url>')
  return text.replace(/\s+/g, ' ').slice(0, 800)
}

async function main() {
  const job = await readJob()
  secret = job.rpcUrl
  const chain = CHAINS[job.network]
  if (chain == null) throw new Error(`unknown network ${job.network}`)
  const transport = http(job.rpcUrl, { timeout: 120_000 })
  const reader = createPublicClient({ chain, transport })
  const chainId = await reader.getChainId()
  if (chainId !== chain.id) throw new Error(`--rpc-url is chain ${chainId}, expected ${chain.id} (${job.network})`)

  const synapse = Synapse.create({ account: job.from, chain, transport, source: job.source })
  const contexts = await synapse.storage.createContexts({ copies: job.copies })
  const providers = contexts.map((ctx) => ({ providerId: ctx.provider.id, serviceURL: ctx.provider.pdp.serviceURL }))
  const prep = await synapse.storage.prepare({
    context: contexts,
    pieceSizes: job.files.map((f) => BigInt(f.sizeBytes)),
  })
  const funding = prep.transaction == null
    ? null
    : { depositUSDFCBaseUnits: prep.transaction.depositAmount, includesApproval: prep.transaction.includesApproval }
  if (funding != null && !job.fund) {
    out({ ok: false, reason: 'funding-needed', funding, providers })
    return 3
  }
  let fundingTx = null
  if (funding != null) {
    note(`funding: deposit ${funding.depositUSDFCBaseUnits} USDFC base units, approval ${funding.includesApproval}`)
    const done = await prep.transaction.execute({ onHash: (hash) => note(`funding tx ${hash}`) })
    fundingTx = done.hash
  }

  // Uploads run `parallel` at a time. While any upload is still in flight, the SDK's piece
  // batcher keeps the addPieces window open, so finished pieces share one on-chain commit
  // instead of paying one commit (and its confirmation wait) each.
  const parallel = Math.max(1, Math.min(16, Number(job.parallel) || 1))
  const files = new Array(job.files.length)
  const failures = []
  let next = 0
  async function worker() {
    while (next < job.files.length) {
      const index = next++
      const file = job.files[index]
      try {
        const info = await stat(file.path)
        if (info.size !== file.sizeBytes) throw new Error(`${file.label} changed size since it was verified`)
        note(`uploading ${file.label} (${file.sizeBytes} bytes)`)
        const result = await synapse.storage.upload(createReadStream(file.path), {
          contexts,
          pieceMetadata: { path: file.label.slice(0, 64) },
        })
        files[index] = {
          label: file.label,
          pieceCid: result.pieceCid.toString(),
          size: result.size,
          complete: result.complete,
          requestedCopies: result.requestedCopies,
          copies: result.copies.map((c) => ({
            providerId: c.providerId, dataSetId: c.dataSetId, pieceId: c.pieceId, role: c.role, retrievalUrl: c.retrievalUrl,
          })),
          failedAttempts: result.failedAttempts.map((f) => ({ providerId: f.providerId, role: f.role, error: describe(f.error, job.rpcUrl) })),
        }
        note(`stored ${file.label} as ${result.pieceCid} on ${result.copies.length}/${result.requestedCopies} providers`)
      } catch (error) {
        failures.push(`${file.label}: ${describe(error, job.rpcUrl)}`)
      }
    }
  }
  await Promise.all(Array.from({ length: Math.min(parallel, job.files.length) }, worker))
  if (failures.length > 0) throw new Error(`${failures.length} upload(s) failed: ${failures.join('; ')}`)
  out({ ok: true, chainId, payer: synapse.client.account.address, providers, funding, fundingTx, files })
  return 0
}

main()
  .then((code) => process.exit(code))
  .catch((error) => {
    out({ ok: false, reason: 'error', error: describe(error, secret) })
    process.exit(1)
  })
