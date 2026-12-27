/** The phone's page as one document, made by the plugin of `electron.vite.config.ts`. */
declare module 'virtual:phone-page' {
  const page: string
  export default page
  /** Its PNG, in base64. */
  export const icon: string
}
