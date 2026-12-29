export type LegalKind = 'privacy' | 'terms' | 'risk' | 'disclaimer' | 'cookies';
export interface LegalDoc { title: string; intro: string; sections: { h: string; p: string[] }[] }
export const LEGAL_KINDS: LegalKind[] = ['risk', 'privacy', 'terms', 'disclaimer', 'cookies'];
export const LEGAL_TITLE: Record<LegalKind, string> = { risk: 'Risk Warning', privacy: 'Privacy Policy', terms: 'Terms and Conditions', disclaimer: 'Disclaimer', cookies: 'Cookies and Storage' };

export function legalDoc(kind: LegalKind, brand: string, email: string): LegalDoc {
  const contact = email ? 'You can write to us at ' + email + '.' : 'You can contact us through the social links on our website.';
  switch (kind) {
    case 'risk': return {
      title: 'Risk Warning', intro: 'Trading foreign exchange, contracts for difference, crypto assets and other leveraged products carries a high level of risk. Please read this page carefully before you trade.',
      sections: [
        { h: 'You can lose your money', p: ['Leverage can multiply your losses as fast as your gains. You can lose some or all of the money you put in, and with some products you can lose more than you deposited. Only trade with money you can afford to lose.'] },
        { h: 'Past results do not predict the future', p: ['Charts, trade reviews and examples shown by ' + brand + ' or its traders describe the past. They do not promise that you will make the same results. No result is guaranteed.'] },
        { h: 'Education, not advice', p: ['Everything on this website and shared by our traders is general information and education. It is not personal investment advice and it does not take your goals, income or situation into account. Make your own decisions, or speak to a licensed adviser.'] },
        { h: 'Prices on this website', p: ['Prices and exchange rates shown here come from third-party providers. They can be delayed, incomplete or wrong. Currency rates are daily reference rates, not live quotes. Never place a trade based only on what you see here.'] },
        { h: 'Signals, copy trading and third parties', p: ['If you follow someone else\u2019s ideas, you still carry all the risk of your own account. Be careful of anyone who promises fixed profits or asks you to send money to a personal account.'] },
        { h: 'Your responsibility', p: ['Check that trading these products is legal where you live, understand how your broker charges fees and how margin calls work, and keep your own records for tax.'] },
      ],
    };
    case 'privacy': return {
      title: 'Privacy Policy', intro: brand + ' respects your privacy. This page explains what we collect, why, and the choices you have.',
      sections: [
        { h: 'What we collect', p: ['If you answer the cookie question, we may record accept or reject, the date and a random number that does not name you.', 'Visitors: the website does not ask you to register. Your browser may send standard technical data (such as device type and the pages opened) to our hosting provider.', 'Clients: when administrators create your account we hold your name, email address, the role we gave you, your sign-in history, and the content you add inside the app (for example setups, journal entries and messages).'] },
        { h: 'Why we use it', p: ['To run your account, keep it secure, show you the features you use, send alerts you asked for, and answer your messages. We do not sell your personal data.'] },
        { h: 'Where it is kept', p: ['Account data is stored with our infrastructure providers (database and hosting). They process it for us under their own security and privacy terms.'] },
        { h: 'Passwords and banking details', p: ['We never ask for your bank password, card PIN or online banking login. If someone claiming to be us asks, do not give it.'] },
        { h: 'Your choices', p: ['You can ask to see, correct or delete your data, or close your account. ' + contact], },
        { h: 'Third-party services', p: ['This website loads market prices from CoinGecko, Coinbase, Kraken and TradingView, fonts from Google, daily exchange rates from the European Central Bank (through frankfurter.app), country flags from flagcdn.com, and live news video from YouTube. Those services receive your device\u2019s network address when your browser contacts them, and apply their own policies.'] },
        { h: 'Children', p: ['Our services are for adults. We do not knowingly collect data from anyone under 18.'] },
        { h: 'Changes', p: ['We may update this policy. The date at the bottom of the page shows the last change.'] },
      ],
    };
    case 'terms': return {
      title: 'Terms and Conditions', intro: 'By using this website or a client account you agree to these terms. If you do not agree, please do not use them.',
      sections: [
        { h: 'Who we are', p: [brand + ' is a group of independent traders who share education and market commentary. We are not a broker, bank or fund, and we do not hold client money.'] },
        { h: 'Client accounts', p: ['Accounts are created by our administrators. There is no public sign-up. Keep your login details and two-step codes private. You are responsible for everything done through your account. Tell us at once if you think someone else has used it.'] },
        { h: 'Acceptable use', p: ['Do not misuse the service: no attempts to break into it, copy it automatically, spam other members, harass anyone, or post unlawful or misleading content. We may suspend or close accounts that do.'] },
        { h: 'Content and intellectual property', p: ['The website, app, logos, text and design belong to us or our licensors. You may use them for your own personal, non-commercial purposes. Do not republish our material without written permission.'] },
        { h: 'No advice, no guarantee', p: ['Everything we publish is education and opinion. Trading is risky (see the Risk Warning). We do not promise profits and we are not responsible for trading losses.'] },
        { h: 'Availability', p: ['We work to keep the service running but do not promise it will always be available or free from errors. Features can change.'] },
        { h: 'Limit of liability', p: ['To the extent the law allows, we are not liable for indirect or consequential losses, lost profits, or losses caused by delays or errors in third-party data.'] },
        { h: 'Changes and contact', p: ['We may update these terms; continued use means you accept the new version. ' + contact] },
      ],
    };
    case 'disclaimer': return {
      title: 'Disclaimer', intro: 'Please read this together with the Risk Warning.',
      sections: [
        { h: 'Information only', p: ['Content on this website is for general information and education. It is not an offer, a solicitation or a recommendation to buy or sell any financial product.'] },
        { h: 'Traders are individuals', p: ['The traders named on this website speak for themselves. What they share reflects their own views and is not a promise of results.'] },
        { h: 'Third-party data and links', p: ['We show prices, rates, news video and links from other companies. We do not control them and are not responsible for their accuracy or content.'] },
        { h: 'No financial relationship', p: ['Viewing this website does not create an advisory, brokerage or fiduciary relationship between you and us.'] },
      ],
    };
    default: return {
      title: 'Cookies and Storage', intro: 'This page explains what small pieces of data this website keeps on your device.',
      sections: [
        { h: 'What is stored', p: ['If you accept, this website keeps a few items in your browser\u2019s local storage: the last prices and website text it fetched, and choices you make such as saved coins, lesson progress, your checklist, trading notes and news channel. They are not used for advertising.', 'Your accept or reject choice is always kept on your device. We may also record it on our server with a random number that does not name you.', 'When you sign in as a client, the sign-in session is also stored in your browser so you stay signed in.'] },
        { h: 'Third parties', p: ['The live news video is provided by YouTube. If you press play, YouTube may set its own cookies. We do not control them.'] },
        { h: 'Your choice', p: ['Use Cookie choices at the bottom of the website to change your answer. You can also clear site data in your browser settings. The website still works afterwards.'] },
      ],
    };
  }
}
// yk-eof
