import { processImage } from './images.js'
self.onmessage = async ({ data }) => {
  try {
    self.postMessage(await processImage(data.file, data.slug, data.settings))
  } catch (error) {
    self.postMessage({ error: error.message })
  }
}
