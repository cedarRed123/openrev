import { iconArrowRight } from '../icons';
import './legal.css';

/**
 * Terms of Use and Privacy Policy. Drafted from the privacy-policy and terms-of-service skills for a free,
 * unmaintained hobby project run by one individual. Plain text, no lawyer review.
 */
export const LEGAL_DATE = 'November 18, 2026';

const TERMS = `
<p>These terms are an agreement between you and the individual who built and runs orev ("the operator", "we"). By signing in or using orev ("the app") you accept them. If you do not accept them, do not use the app.</p>
<h2>1. What orev is</h2>
<p>orev is a free hobby study app run by one individual. It has no support team and is provided to anyone who wants to try it. It is <strong>not maintained</strong>: bugs may never be fixed, features may change or disappear, and the app or your data may be shut down or deleted at any time, for any reason, without notice.</p>
<p>You can leave an optional tip for the operator through PayPal or Venmo. Everyone gets the same access and features regardless of whether they tip. Each provider handles its payments under its user agreement (<a href="https://www.paypal.com/us/legalhub/paypal/useragreement-full" rel="noreferrer">PayPal</a> or <a href="https://venmo.com/legal/us-user-agreement/" rel="noreferrer">Venmo</a>).</p>
<h2>2. No support</h2>
<p>There is no support or help desk. The operator does not take bug reports, feature requests, or account requests, and does not fix things on request. Please do not email to ask for fixes. The only address is for <strong>copyright, legal or takedown notices</strong>: <a href="mailto:ntfishman@gmail.com">ntfishman@gmail.com</a>. Other messages may go unanswered.</p>
<h2>3. Who can use it</h2>
<p>You must be at least 13 years old (and old enough to agree to these terms where you live, or have a parent or guardian who agrees for you). You sign in with a Google account, you are responsible for it, and you may only use your own account.</p>
<h2>4. Study use only, not medical advice</h2>
<p>orev is a study aid for learning vocabulary and word parts. Nothing in it is medical, health, legal or professional advice. Do not use it to diagnose, treat or make any decision about a real person. Quiz content, explanations and word lists may be wrong or out of date. Explanations produced by an AI model can be wrong; check anything that matters against a reliable source.</p>
<h2>5. No affiliation, third-party material</h2>
<p>orev is an independent project. It is not affiliated with, endorsed by, or sponsored by any publisher, school, instructor, textbook, or product named or referred to in it (including Wiley and Taber's), and all third-party names and materials belong to their owners. Study material in the app is provided only as a personal study aid. Do not copy, scrape, redistribute, or republish it.</p>
<h2>6. Your data</h2>
<p>Your study progress and settings belong to you. You give the operator only the limited permission needed to store them in the app's cloud database so the app can work for you. How data is handled is described in the Privacy Policy. You can delete your account and data yourself in Settings.</p>
<h2>7. Acceptable use</h2>
<p>Do not break the law, try to access anyone else's account or data, probe or attack the service, overload it, bypass its access controls, scrape it, or reverse engineer it. Anything that looks like abuse may be blocked without notice.</p>
<h2>8. AI features and your own keys</h2>
<p>If you connect an AI provider you pick it and you are responsible for its cost, its terms, and what you send to it. Anything you send to a third-party AI provider is governed by that provider, not by the operator. API keys you type into the app are your responsibility.</p>
<h2>9. Third-party services</h2>
<p>The app runs on Google Firebase (sign-in, database, hosting). Those services have their own terms and may fail, change, or stop at any time. The operator is not responsible for them.</p>
<h2 class="legal-caps">10. No warranty</h2>
<p class="legal-caps">The app is provided "as is" and "as available", without warranties of any kind, express or implied, including accuracy, fitness for a particular purpose, availability, security, non-infringement, or that it will be error-free or keep your data. Use it at your own risk.</p>
<h2 class="legal-caps">11. Limitation of liability and release</h2>
<p class="legal-caps">To the fullest extent the law allows, the operator is not liable for any claim, loss or damage of any kind arising from the app or from your use of it, including lost or wrong study data, lost grades, wrong answers, downtime, data breaches, or reliance on any content. You release the operator from all such claims. Because the app is free, if a court finds the operator liable anyway, the total is limited to zero dollars ($0) to the fullest extent permitted by law. Some places do not allow some of these limits, so they apply only as far as the law allows.</p>
<h2>12. Indemnity</h2>
<p>To the extent the law allows, you agree not to hold the operator responsible for claims that arise from your own use of the app, your content, your AI provider use, or your breach of these terms.</p>
<h2>13. Ending</h2>
<p>You can stop using the app at any time and delete your account and data in Settings. The operator can suspend, change, or end the app or any account at any time. Sections that by their nature should survive (including 5, 10, 11, 12 and 15) do.</p>
<h2>14. Changes</h2>
<p>These terms may change. The current version is always the one on this page, with its date. Continuing to use the app after a change means you accept it.</p>
<h2>15. General</h2>
<p>These terms are governed by the laws that apply where the operator lives, without regard to conflict-of-law rules. If part of these terms is unenforceable, the rest still applies. These terms and the Privacy Policy are the whole agreement between you and the operator about the app. Not enforcing a term is not giving it up.</p>`;

const PRIVACY = `
<p>This explains what orev stores about you. orev is a free hobby project run by one individual. It shows no ads and has no analytics or tracking. The operator may receive optional tips through PayPal or Venmo.</p>
<h2>1. What is collected</h2>
<ul>
<li><strong>Google sign-in:</strong> when you sign in, Google gives Firebase Authentication your Google account ID, email address, name and profile photo link.</li>
<li><strong>Your study data:</strong> chapters you open, answers and scores, flashcard schedules, test grades, daily study activity, coach notes, saved AI chat threads about questions, and your AI settings. These are stored under your own account.</li>
<li><strong>AI settings:</strong> if you set up an AI provider, its address, model and any API key you type are saved in your account record so they follow you between devices. Do not enter a key you are not willing to store this way.</li>
<li><strong>On your device:</strong> your browser's local storage keeps preferences (theme, motion, last chapter, filters) and cached data. These are needed for the app to work; they are not used for tracking or advertising.</li>
<li><strong>Not collected by orev:</strong> no payment information, no location, no contacts, no advertising IDs, no analytics.</li>
</ul>
<h2>2. How it is used</h2>
<p>Only to run the app for you: to sign you in, to save and show your own progress, and to sync it between your devices. The operator does not use your data for anything else, does not sell it, does not share it, and does not use it for marketing, advertising, profiling, or training AI.</p>
<h2>3. Where it is stored</h2>
<p>Everything is stored with Google Firebase (Authentication, Firestore database, Hosting) in the way Google normally stores it, which may be on servers in the United States or elsewhere. Google may process it under Google's own terms and privacy policy. The operator owns the project and so technically has administrator access to the database, but does not look at users' data. Access rules in the database only let each signed-in account read and write its own data.</p>
<h2>4. Who else gets data</h2>
<ul>
<li><strong>Google / Firebase</strong>, as described above.</li>
<li><strong>AI providers you choose:</strong> if you use AI features, the question text and chat messages you send go to that provider (or stay on your device if you pick the in-browser model). That provider's privacy policy applies, not this one.</li>
<li><strong>PayPal and Venmo:</strong> the app displays optional tip links and QR codes. orev does not send either provider your account or study data. If you send a tip, your selected provider processes it under its own privacy policy (<a href="https://www.paypal.com/us/legalhub/paypal/privacy-full" rel="noreferrer">PayPal</a> or <a href="https://venmo.com/legal/us-privacy-policy/" rel="noreferrer">Venmo</a>). The operator can see the transaction details the provider shares with the recipient. Those details are separate from your orev account.</li>
<li>The operator does not sell or disclose your data, except where a law requires it.</li>
</ul>
<h2>5. How long it is kept</h2>
<p>Until you delete it or the operator shuts the app down. There is no scheduled backup or archive kept by the operator beyond what Google keeps.</p>
<h2>6. Your choices: deleting your data</h2>
<p>You control your data yourself. In <strong>Settings → Your data</strong> you can permanently delete your study data and your account. Deleting cannot be undone. You can also clear your browser's site data to remove what is stored on your device. Exporting your data is not offered. Where privacy laws give you rights to access, correct or delete data, the in-app deletion is the way the operator provides them. For legal or privacy notices only, you can email <a href="mailto:ntfishman@gmail.com">ntfishman@gmail.com</a>; there is no support and replies are not promised.</p>
<h2>7. Security</h2>
<p>Data is protected by Google's infrastructure and by database rules that keep each account's data separate. No system is perfectly secure, and the operator makes no promise that data will stay private, correct, or available.</p>
<h2>8. Children</h2>
<p>orev is not meant for children under 13 and does not knowingly collect data from them. Do not use it if you are under 13.</p>
<h2>9. Regions</h2>
<p>orev is not designed for or marketed to people in the European Economic Area, the United Kingdom, or any other region with special rules for operators. If you use it from such a region, you do so on your own initiative and your data is handled as described here.</p>
<h2>10. Changes</h2>
<p>This policy may change. The current version is always the one on this page, with its date. Changes are not announced individually.</p>`;

export function renderLegal(root: HTMLElement, kind: 'terms' | 'privacy'): void {
  const terms = kind === 'terms';
  root.innerHTML = `
    <div class="view view--narrow legal">
      <header class="sign"><div><p class="sign-where"><span>Legal</span></p><h1>${terms ? 'Terms of Use' : 'Privacy Policy'}</h1><p>Last updated ${LEGAL_DATE}.</p></div>
        <div class="sign-actions"><a href="#/" class="backlink">${iconArrowRight}Back</a></div></header>
      <section class="panel">${terms ? TERMS : PRIVACY}</section>
      <p class="legal-foot"><a href="#/terms">Terms of Use</a><a href="#/privacy">Privacy Policy</a></p>
    </div>`;
}
