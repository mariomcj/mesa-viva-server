// ============================================================
//  LINKS DA PÁGINA — troque aqui. Deixe "" para esconder.
// ============================================================

/** Página do app na Google Play. */
export const GOOGLE_PLAY_URL = 'https://play.google.com/store/apps/details?id=mesa.viva'

/** ID do vídeo do trailer no YouTube (o trecho depois de "v=" no link). Vazio = "trailer em breve". */
export const TRAILER_YOUTUBE_ID = ''

/** Download direto do APK (opcional, aparece discreto na chamada final). */
export const APK_URL = '/mesa-viva-latest.apk'

/** Redes sociais. Só aparecem as que tiverem link. */
export const SOCIAL_LINKS = {
  instagram: '',
  tiktok: '',
  youtube: '',
  discord: '',
  x: '',
}

/** Livro de regras ilustrado (página estática em public/livro-de-regras/, gerada por livro-de-regras/gerar-livro.js). */
export const RULEBOOK_URL = '/livro-de-regras/'
/** O mesmo livro em inglês (gerado junto, em public/en/livro-de-regras/). */
export const RULEBOOK_URL_EN = '/en/livro-de-regras/'
export const rulebookUrl = (lang: 'pt' | 'en') => (lang === 'en' ? RULEBOOK_URL_EN : RULEBOOK_URL)

export const PRIVACY_URL = '/privacidade.html'
export const DELETE_ACCOUNT_URL = '/excluir-conta.html'
export const CONTACT_EMAIL = 'mariomcj@gmail.com'

/** Endereço público do site (usado no SEO e no Open Graph). */
export const SITE_URL = 'https://mesa-viva.proflow.online/'
