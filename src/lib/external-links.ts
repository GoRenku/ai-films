// Link tags follow the studio repository's web analytics convention (plan 0234).
const RENKU_TAGS = 'utm_source=latentmatinee&utm_medium=referral&utm_campaign=always-on';

/** gorenku.com from the footer disclosure line. */
export const RENKU_FOOTER_URL = `https://gorenku.com/?${RENKU_TAGS}&utm_content=footer`;

/** gorenku.com from the About page's "Who makes Latent Matinee" section. */
export const RENKU_ABOUT_URL = `https://gorenku.com/?${RENKU_TAGS}&utm_content=about`;

/** gorenku.com from the "Renku Studio" link at the end of the main navigation. */
export const RENKU_HEADER_URL = `https://gorenku.com/?${RENKU_TAGS}&utm_content=header`;

/** gorenku.com from the Renku Studio card in a film page's sidebar. */
export const RENKU_FILM_URL = `https://gorenku.com/?${RENKU_TAGS}&utm_content=film-aside`;
