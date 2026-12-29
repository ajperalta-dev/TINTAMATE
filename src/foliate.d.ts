declare module 'foliate-js/epub.js' {
  export class EPUB {
    constructor(loader: object)
    init(): Promise<void>
    metadata: { title: unknown; author: unknown }
    sections: { createDocument(): Promise<Document>; linear: string }[]
    getCover(): Promise<Blob | null>
    destroy(): void
  }
}
