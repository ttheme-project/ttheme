import { previewKeys } from '../messages/tui/preview-keys.ts'
import { hubNext } from './hub.ts'

export const PREVIEW_KEYS = previewKeys(hubNext('preview'))
