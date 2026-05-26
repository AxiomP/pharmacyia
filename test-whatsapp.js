/**
 * Standalone WhatsApp Test Script
 * Tests WhatsApp Web.js and Puppeteer initialization outside of Next.js
 *
 * Usage: node test-whatsapp.js
 */

const { Client, LocalAuth } = require('whatsapp-web.js')
const path = require('path')
const fs = require('fs')

console.log('=====================================')
console.log('WhatsApp Standalone Test')
console.log('=====================================\n')

// Check if Chrome is installed
const chromePath = 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe'
const chromeExists = fs.existsSync(chromePath)

console.log(`System Chrome: ${chromeExists ? '✓ Found' : '✗ Not found'}`)
if (chromeExists) {
  console.log(`  Path: ${chromePath}`)
}

// Create client
console.log('\nCreating WhatsApp client...')
const sessionPath = path.join(process.cwd(), '.wwebjs_auth', 'test-pharmacy')
console.log(`Session path: ${sessionPath}`)

const client = new Client({
  authStrategy: new LocalAuth({
    clientId: 'test-pharmacy',
    dataPath: sessionPath,
  }),
  authTimeoutMs: 90000, // 90 seconds for QR code generation
  webVersionCache: {
    type: 'remote',
    remotePath: 'https://raw.githubusercontent.com/wppconnect-team/wa-version/main/html/2.2412.54.html',
  },
  puppeteer: {
    headless: true,
    timeout: 120000, // 120 seconds timeout
    dumpio: true, // Show browser console output
    ...(chromeExists && { executablePath: chromePath }),
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-accelerated-2d-canvas',
      '--no-first-run',
      '--disable-gpu',
      '--disable-software-rasterizer',
      '--disable-extensions',
      '--user-agent=Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36',
      '--disable-blink-features=AutomationControlled',
    ],
  },
})

console.log(`Using: ${chromeExists ? 'System Chrome' : 'Chromium bundled'}`)
console.log(`Dumpio: enabled (will show browser logs)`)
console.log(`webVersionCache: Using fixed WA Web version 2.2412.54`)
console.log(`authTimeoutMs: 90 seconds\n`)

// Track QR code reception
let qrReceived = false
let initStartTime = Date.now()

// Event handlers
client.on('qr', (qr) => {
  const elapsed = ((Date.now() - initStartTime) / 1000).toFixed(2)
  console.log(`\n✓ QR CODE RECEIVED after ${elapsed}s!`)
  console.log(`  Length: ${qr.length} characters`)
  console.log(`  First 50 chars: ${qr.substring(0, 50)}...`)
  qrReceived = true

  // Success! Exit after 1 second
  setTimeout(() => {
    console.log('\n=====================================')
    console.log('✓ TEST PASSED')
    console.log('QR code was generated successfully!')
    console.log('WhatsApp Web.js + Puppeteer working!')
    console.log('=====================================')
    process.exit(0)
  }, 1000)
})

client.on('loading_screen', (percent, message) => {
  console.log(`Loading WhatsApp Web: ${percent}% - ${message}`)
})

client.on('authenticated', () => {
  console.log('✓ Authenticated!')
})

client.on('auth_failure', (msg) => {
  console.error('✗ Auth failure:', msg)
  process.exit(1)
})

client.on('ready', () => {
  console.log('✓ Client is ready!')
  console.log('\n=====================================')
  console.log('✓ TEST PASSED')
  console.log('Client connected successfully!')
  console.log('=====================================')
  process.exit(0)
})

client.on('disconnected', (reason) => {
  console.log('Disconnected:', reason)
})

// Timeout after 90 seconds
setTimeout(() => {
  if (!qrReceived) {
    const elapsed = ((Date.now() - initStartTime) / 1000).toFixed(2)
    console.error('\n=====================================')
    console.error('✗ TEST FAILED')
    console.error(`TIMEOUT: No QR code after ${elapsed}s`)
    console.error('=====================================')
    console.error('\nPossible causes:')
    console.error('1. Puppeteer cannot launch browser')
    console.error('2. Windows blocking browser execution')
    console.error('3. Missing dependencies (Visual C++)')
    console.error('4. Firewall/Antivirus blocking')
    console.error('5. Browser launch timeout')
    process.exit(1)
  }
}, 90000)

// Start initialization
console.log('Initializing client (this may take 5-30 seconds)...')
console.log('---\n')

client.initialize().catch((err) => {
  console.error('\n=====================================')
  console.error('✗ INITIALIZATION ERROR')
  console.error('=====================================')
  console.error('Error:', err.message)
  console.error('\nFull error:')
  console.error(err)
  if (err.stack) {
    console.error('\nStack trace:')
    console.error(err.stack)
  }
  process.exit(1)
})
