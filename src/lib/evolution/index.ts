/**
 * Evolution API - Public API
 * Re-exports all public functions from submodules
 */

// Core types
export type { EvolutionResponse, InstanceInfo, ConnectionState, QRCodeResponse } from './client'

// Instance lifecycle
export {
  createInstance,
  connectInstance,
  getConnectionState,
  fetchInstance,
  logoutInstance,
  deleteInstance,
  isConnected,
  isConnectedWithRetry,
  fetchQrCode,
  disconnectInstance,
  getOrCreateInstanceWithQR,
  fetchProfilePicture,
} from './instance'

// Messaging
export {
  sendTextMessage,
  sendTextMessageWithRetry,
  sendButtonMessage,
  sendListMessage,
} from './messaging'

// Webhook configuration
export { setWebhook } from './webhook-config'

// Multi-tenancy
export {
  getInstanceNameForPharmacy,
  getPharmacyIdForInstance,
  generateInstanceName,
} from './multi-tenant'
