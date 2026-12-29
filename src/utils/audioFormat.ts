const CANDIDATES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4']

/** Format d'enregistrement du navigateur : WebM, ou MP4 sur les iPad/iPhone qui ne gèrent pas WebM. */
export function recorderMimeType(): string | undefined {
  return CANDIDATES.find(type => MediaRecorder.isTypeSupported(type))
}

export function audioExtension(mimeType: string): 'mp4' | 'webm' {
  return mimeType.includes('mp4') ? 'mp4' : 'webm'
}
