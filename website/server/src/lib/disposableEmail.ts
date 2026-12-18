import dns from 'node:dns/promises';
import { LRUCache } from 'lru-cache';

/**
 * Disposable & Temporary Email Detection Module
 *
 * Validates email structure, rejects temporary/disposable/relay providers
 * (via npm disposable-email-domains + built-in heuristics), verifies real DNS MX
 * records + blocks disposable MX hosts, and canonicalizes inbox aliases.
 */

// Strict RFC 5322 compatible email regex
const EMAIL_REGEX = /^[a-zA-Z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?(?:\.[a-zA-Z0-9](?:[a-zA-Z0-9-]{0,61}[a-zA-Z0-9])?)+$/;

// Set of known disposable / throwaway email provider domains (lowercased)
const DISPOSABLE_DOMAINS = new Set<string>([
  '0815.ru',
  '10minemail.com',
  '10minutemail.be',
  '10minutemail.cf',
  '10minutemail.co.uk',
  '10minutemail.co.za',
  '10minutemail.com',
  '10minutemail.de',
  '10minutemail.ga',
  '10minutemail.gq',
  '10minutemail.info',
  '10minutemail.ml',
  '10minutemail.net',
  '10minutemail.nl',
  '10minutemail.org',
  '10minutemail.pl',
  '10minutemailbox.com',
  '10minutemailpro.com',
  '20minutemail.com',
  '20minutemail.it',
  '2prong.com',
  '33mail.com',
  'abcvg.com',
  'amilelegit.com',
  'anonaddy.me',
  'anonbox.net',
  'anonymbox.com',
  'antichef.com',
  'antichef.net',
  'antispam.de',
  'armyspy.com',
  'baxomale.ht.cx',
  'beefmilk.com',
  'bigstring.com',
  'binkmail.com',
  'bio-muesli.net',
  'bitmessage.ch',
  'blackhole.io',
  'bobmail.info',
  'brefmail.com',
  'bspamfree.org',
  'bupkis.org',
  'burnermail.io',
  'cachedot.net',
  'cashette.com',
  'centermail.com',
  'centermail.net',
  'chacuo.net',
  'chogmail.com',
  'choicemail1.com',
  'clrmail.com',
  'cobrabit.com',
  'comic.com',
  'cool.fr.nf',
  'correo.blogos.net',
  'cosmorph.com',
  'courriel.fr.nf',
  'courrieltemporaire.com',
  'crapmail.org',
  'crazymailing.com',
  'cuvox.de',
  'dandikmail.com',
  'dayrep.com',
  'deadaddress.com',
  'deadfake.cf',
  'deadfake.ga',
  'deadfake.gq',
  'deadfake.ml',
  'deadfake.tk',
  'delikmail.com',
  'despam.it',
  'despammed.com',
  'devnullmail.com',
  'dfgh.net',
  'digitalsanctuary.com',
  'discard.email',
  'discard.im',
  'discardmail.com',
  'discardmail.de',
  'disposable.com',
  'disposable.email',
  'disposableinbox.com',
  'disposablemail.com',
  'dispostable.com',
  'dodgeit.com',
  'dodgit.com',
  'dontreg.com',
  'dontsendmespam.de',
  'drdrb.com',
  'drdrb.net',
  'dropmail.me',
  'duetmail.com',
  'dump-email.info',
  'dumpemail.de',
  'dumpmail.de',
  'dumpyemail.com',
  'e4ward.com',
  'easytrashmail.com',
  'einrot.com',
  'email-fake.com',
  'email-free.org',
  'email-generator.org',
  'email-jetable.fr',
  'email-temp.com',
  'email60.com',
  'emailage.com',
  'emaildienst.de',
  'emailgo.de',
  'emailias.com',
  'emailigo.de',
  'emailinfive.com',
  'emailmiser.com',
  'emailondeck.com',
  'emailproxsy.com',
  'emailresender.com',
  'emailsensei.com',
  'emailservice.biz',
  'emailshelf.com',
  'emailslots.com',
  'emailspao.com',
  'emailspoon.com',
  'emailstogo.com',
  'emailszone.com',
  'emailtemporaneo.com',
  'emailtemporaneo.net',
  'emailtemporar.ro',
  'emailtemporario.com.br',
  'emailthe.net',
  'emailto.de',
  'emailure.net',
  'emailvalid.com',
  'emailx.at.tc',
  'emailx.biz',
  'emailz.org',
  'emeil.in',
  'emeil.ir',
  'ephemail.net',
  'epicemail.net',
  'evade.me.uk',
  'everymail.biz',
  'evopo.com',
  'exp-mail.com',
  'expires-30-days.org',
  'expires-today.org',
  'extramail.biz',
  'eyepaste.com',
  'ezmail.at.tc',
  'ezmail.biz',
  'fake-box.com',
  'fake-email.pp.ua',
  'fake-mail.biz',
  'fake-mail.org',
  'fakeemail.net',
  'fakeinbox.com',
  'fakemail.io',
  'fakemail.net',
  'fakemailgenerator.com',
  'fakermail.com',
  'fast-email.org',
  'fast-mail.org',
  'fastacura.com',
  'fastchevy.com',
  'fastchrysler.com',
  'fastdodge.com',
  'fastford.com',
  'fasthonda.com',
  'fastmazda.com',
  'fastmitsubishi.com',
  'fastnissan.com',
  'fastsubaru.com',
  'fastsuzuki.com',
  'fasttoyota.com',
  'fastyamaha.com',
  'filzmail.com',
  'fivemail.de',
  'fixmail.at.tc',
  'fleckens.hu',
  'flemail.ru',
  'fly-mailer.com',
  'flyspam.com',
  'footard.com',
  'forward.cat',
  'free-email.org',
  'freemail.ms',
  'freemailnospam.free.fr',
  'freemailstore.com',
  'freundin.ru',
  'front14.org',
  'fudgegot.info',
  'fux0ringduh.com',
  'garbage-mail.com',
  'garbagemail.org',
  'gemmail.net',
  'generator.email',
  'get-mail.at.tc',
  'get-mail.biz',
  'get1mail.com',
  'get2mail.fr',
  'getairmail.com',
  'getnada.com',
  'getonemail.biz',
  'getonemail.com',
  'getonemail.net',
  'ghostmailer.net',
  'giantmail.de',
  'gimme-food.com',
  'ginormousmail.com',
  'girlymail.com',
  'gishpuppy.com',
  'glammail.net',
  'globalmail.biz',
  'gluemail.biz',
  'go-email.org',
  'go-mailer.com',
  'go-spam.com',
  'gocoolmail.com',
  'gokeymail.com',
  'golfingmail.com',
  'goroundmail.com',
  'gotspam.org',
  'grapemail.net',
  'greensloth.com',
  'grr.la',
  'guerrillamail.biz',
  'guerrillamail.block',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'guerrillamailblock.com',
  'gustr.com',
  'haltospam.com',
  'harakirimail.com',
  'hartbot.de',
  'hasmail.biz',
  'hatespam.org',
  'hazelnutmail.com',
  'headstrongmail.com',
  'heapsmail.com',
  'herp.in',
  'hide-mail.com',
  'hidemail.biz',
  'hidemail.de',
  'hidemail.info',
  'hidemail.net',
  'hidemail.org',
  'hidemailbox.com',
  'highdefinitionmail.com',
  'hintmail.com',
  'hitmail.biz',
  'hizmail.com',
  'hmamail.com',
  'hogmail.biz',
  'homemail.biz',
  'hopmail.biz',
  'hot-mail.at.tc',
  'hot-mailer.com',
  'hot-spam.com',
  'hotemails.biz',
  'hotletters.biz',
  'hotletters.net',
  'hotletterz.biz',
  'hotletterz.net',
  'hotm.at.tc',
  'hotm.biz',
  'hotmailer.at.tc',
  'hotpop.com',
  'hovermail.biz',
  'hoxmail.com',
  'html-email.org',
  'hugeinbox.com',
  'hugemail.biz',
  'humn.ws',
  'hypermail.biz',
  'hyperspam.com',
  'i-mail.at.tc',
  'i-mailer.com',
  'i-spam.com',
  'i2pmail.org',
  'iban.is',
  'ibonweb.com',
  'icemail.biz',
  'ich-will-keinen-spam.de',
  'ich-will-keins.de',
  'ich-will-net.de',
  'ich-will.net',
  'id-email.org',
  'id-mailer.com',
  'id-spam.com',
  'idmail.biz',
  'idmailer.com',
  'idspammers.com',
  'ignorelist.com',
  'ihateyouremail.com',
  'iknowwhatyoudid.net',
  'imgof.com',
  'imgv.de',
  'imnobody.net',
  'in-mail.at.tc',
  'in-mailer.com',
  'in-spam.com',
  'inbox.si',
  'inbox2.biz',
  'inboxalias.com',
  'inboxclean.com',
  'inboxclean.org',
  'inboxdesign.me',
  'inboxinc.com',
  'inboxkitten.com',
  'inboxproxy.com',
  'inboxstore.me',
  'incognitomail.com',
  'incognitomail.net',
  'incognitomail.org',
  'inorbitmail.com',
  'insorg-mail.info',
  'instant-email.biz',
  'instant-email.info',
  'instant-email.net',
  'instant-email.org',
  'instant-mail.biz',
  'instant-mail.info',
  'instant-mail.net',
  'instant-mail.org',
  'instant-mailer.com',
  'instant-spam.com',
  'instantaddress.biz',
  'instantaddress.net',
  'instantaddress.org',
  'instantemail.at.tc',
  'instantemail.biz',
  'instantemailaddress.com',
  'instantmail.at.tc',
  'instantmail.biz',
  'instantmail.org',
  'instantmailer.biz',
  'instantmailer.com',
  'instantmailer.net',
  'instantmailer.org',
  'instantreceive.com',
  'intermail.biz',
  'internet-email.org',
  'internet-mailer.com',
  'internet-spam.com',
  'internetemails.net',
  'internetletters.biz',
  'internetletters.net',
  'intomail.biz',
  'intomail.com',
  'intomail.net',
  'intomail.org',
  'ioviso.biz',
  'ioviso.com',
  'ip6.li',
  'ipoo.org',
  'iprimus.biz',
  'itemp.email',
  'itempmail.com',
  'itsme.at.tc',
  'itsspruce.com',
  'itsvortex.com',
  'j-mail.at.tc',
  'jetable.com',
  'jetable.fr.nf',
  'jetable.net',
  'jetable.org',
  'jetable.pp.ru',
  'jetables.biz',
  'jourrapide.com',
  'junk-mail.at.tc',
  'junk1e.com',
  'junkemail.at.tc',
  'junkmail.at.tc',
  'junkmail.biz',
  'junkmail.net',
  'junkmail.org',
  'junkmail0.com',
  'junkmail1.com',
  'junkmail2.com',
  'junkmailer.biz',
  'junkmailfilter.com',
  'just-email.org',
  'justemail.at.tc',
  'justemail.biz',
  'justmail.at.tc',
  'justmail.biz',
  'justmailer.com',
  'kaffeeschluerfer.com',
  'kasmail.com',
  'kasper.in',
  'keepmymail.com',
  'keemail.me',
  'kein-bock-auf-spam.de',
  'keine-werbung.de',
  'keinen-bock-auf-spam.de',
  'keinen-spam.de',
  'keinspam.biz',
  'keinspam.de',
  'keinspam.info',
  'keinspam.net',
  'keinspam.org',
  'kick-spam.com',
  'kill-the-spam.com',
  'killmail.biz',
  'killmail.net',
  'klzlk.com',
  'koszmail.pl',
  'kurzepost.de',
  'labetterave.com',
  'last-minute-mail.com',
  'last-minute-mail.de',
  'lastminutemail.biz',
  'lastminutemail.com',
  'lastminutemail.de',
  'lastminutemail.net',
  'lastminutemail.org',
  'lawlita.com',
  'lazyinbox.com',
  'lead-seller.com',
  'lellno.com',
  'letthemeatspam.com',
  'letterbox.biz',
  'lifebyfood.com',
  'link2mail.net',
  'liteemail.biz',
  'litemail.at.tc',
  'litemail.biz',
  'litemailer.com',
  'littleinbox.com',
  'liveemail.biz',
  'livemail.at.tc',
  'livemailer.com',
  'lolfreak.net',
  'lolito.com',
  'lookugly.com',
  'loves-it.com',
  'lovesit.biz',
  'loveyourspam.com',
  'lowcostemail.com',
  'lowcostmail.com',
  'lukin.ch',
  'luna-mail.com',
  'lutak.com',
  'm2x.eu',
  'mac-address.org',
  'magicemail.biz',
  'magicmail.at.tc',
  'magicmailer.com',
  'mail-drop.net',
  'mail-easy.com',
  'mail-free.biz',
  'mail-ghost.com',
  'mail-owl.com',
  'mail-owl.de',
  'mail-temp.com',
  'mail-temp.net',
  'mail-temporaire.com',
  'mail-temporaire.fr',
  'mail-to.biz',
  'mail-trash.com',
  'mail.by',
  'mail.ht.cx',
  'mail.ru.ms',
  'mail2rss.org',
  'mail333.com',
  'mail4-you.com',
  'mail4free.biz',
  'mailambit.com',
  'mailas.com',
  'mailay.com',
  'mailbare.com',
  'mailblocks.com',
  'mailcan.com',
  'mailcatch.com',
  'maildrop.cc',
  'mailexpire.com',
  'mailforspam.com',
  'mailhazard.com',
  'mailimate.com',
  'mailin8r.com',
  'mailinate.com',
  'mailinator.com',
  'mailinator.net',
  'mailinator.org',
  'mailinator2.com',
  'mailismagic.com',
  'mailmetrash.com',
  'mailmoat.com',
  'mailnesia.com',
  'mailnull.com',
  'mailsac.com',
  'mailshell.com',
  'mailtothis.com',
  'meltmail.com',
  'mintemail.com',
  'mycleaninbox.com',
  'mytemp.email',
  'mytempemail.com',
  'nada.email',
  'nada.ltd',
  'nobulk.com',
  'noclickemail.com',
  'nomail.xl.cx',
  'nospam.ze.tc',
  'nospam4.us',
  'nospamfor.us',
  'nospammail.net',
  'notsharingmy.info',
  'nowmymail.com',
  'objectmail.com',
  'obobbo.com',
  'oneoffmail.com',
  'pookmail.com',
  'privacy.net',
  'proxymail.eu',
  'rcpt.at',
  'recode.me',
  'safetymail.info',
  'sandelf.de',
  'sharklasers.com',
  'shieldemail.com',
  'shortmail.net',
  'sogetthis.com',
  'soodonims.com',
  'spambob.com',
  'spambob.net',
  'spambob.org',
  'spambog.com',
  'spambog.de',
  'spambog.ru',
  'spambox.us',
  'spamcan.org',
  'spamcon.org',
  'spamcorptastic.com',
  'spamcowboy.com',
  'spamday.com',
  'spamex.com',
  'spamfree24.org',
  'spamgourmet.com',
  'spamhole.com',
  'spaminator.de',
  'spammotel.com',
  'spamspot.com',
  'spamtrap.ro',
  'spamyourself.com',
  'temp-mail.io',
  'temp-mail.org',
  'temp-mail.ru',
  'tempail.com',
  'tempemail.co',
  'tempemail.net',
  'tempinbox.com',
  'tempm.com',
  'temporaryemail.net',
  'temporaryinbox.com',
  'tempmail.com',
  'tempmail.net',
  'tempmail.plus',
  'throwawaymail.com',
  'tinemail.com',
  'trash-mail.at',
  'trash-mail.com',
  'trash-mail.de',
  'trash-me.com',
  'trashcanmail.com',
  'trashmail.at',
  'trashmail.com',
  'trashmail.de',
  'trashmail.io',
  'trashmail.net',
  'trashmail.org',
  'trashmailer.com',
  'trashymail.com',
  'trillianpro.com',
  'uggsrock.com',
  'wegwerfmail.de',
  'wegwerfmail.net',
  'wegwerfmail.org',
  'whyspam.me',
  'willhackforfood.biz',
  'wuzup.net',
  'wuzupmail.net',
  'yopmail.com',
  'yopmail.fr',
  'yopmail.net',
  'youpymail.com',
  'zillamail.com',
  'zippymail.info',
  'zoemail.org',
  '1secmail.com',
  '1secmail.net',
  '1secmail.org',
  'addy.io',
  'anonaddy.com',
  'duck.com',
  'guerrillamail.biz',
  'guerrillamail.com',
  'guerrillamail.de',
  'guerrillamail.info',
  'guerrillamail.net',
  'guerrillamail.org',
  'harakirimail.com',
  'inboxkitten.com',
  'mail.tm',
  'mail.gw',
  'maildrop.cc',
  'moakt.com',
  'mozmail.com',
  'relay.firefox.com',
  'simplelogin.co',
  'simplelogin.com',
  'simplelogin.fr',
  'temp-mail.io',
  'temp-mail.org',
  'tempail.com',
  'tempmail.com',
  'tempmail.plus',
  'tempmailo.com',
  'tempr.email',
  'tmailor.com',
  'tmpmail.net',
  'tmpmail.org',
  'emailnator.com',
  'emailfake.com',
  'fviainboxes.com',
  'generator.email',
  'inboxes.com',
  'inbx.io',
  'linshiyouxiang.net',
  'luxusmail.org',
  'mail.td',
  'mailpoof.com',
  'mohmal.im',
  'mohmal.in',
  'smailpro.com',
  '10mail.org',
]);

function getEnvBlockedEmailDomains(): Set<string> {
  const extra = new Set<string>();
  const raw = process.env.BLOCKED_EMAIL_DOMAINS;
  if (!raw) return extra;
  for (const item of raw.split(',')) {
    const clean = item.trim().toLowerCase().replace(/^@/, '');
    if (clean) extra.add(clean);
  }
  return extra;
}

const TRUSTED_EMAIL_PROVIDERS = new Set<string>([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.co.in',
  'yahoo.in',
  'yahoo.co.uk',
  'ymail.com',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'zoho.com',
  'zohomail.in',
  'zohomail.com',
  'aol.com',
  'rediffmail.com',
  'gmx.com',
  'yandex.com',
]);

const TRUSTED_MX_ROOT_DOMAINS = new Set<string>([
  'google.com',
  'googlemail.com',
  'outlook.com',
  'yahoodns.net',
  'zoho.com',
  'zoho.in',
  'icloud.com',
  'protonmail.ch',
  'mimecast.com',
  'pphosted.com',
  'cloudflare.net',
  'secureserver.net',
  'emailsrvr.com',
  'namecheap.com',
  'privateemail.com',
  'registrar-servers.com',
  'hostinger.com',
  'titan.email',
  'ovh.net',
  'yandex.net',
  'yandex.ru',
  'fastmail.com',
  'improvmx.com',
  'forwardemail.net',
  'mailgun.org',
  'sendgrid.net',
  'amazonaws.com',
  'mxhichina.com',
  'qq.com',
  'messagingengine.com',
]);

const REMOTE_BLOCKLIST_FEEDS = [
  'https://raw.githubusercontent.com/disposable-email-domains/disposable-email-domains/main/disposable_email_blocklist.conf',
  'https://raw.githubusercontent.com/7c/fakefilter/main/txt/data.txt',
] as const;

const REMOTE_FEED_TTL_MS = 12 * 60 * 60_000;
let remoteDisposableDomains = new Set<string>();
let remoteFeedsLoadedAt = 0;
let activeRemoteFeedLoad: Promise<void> | null = null;

let cachedCombinedDomains: Set<string> | null = null;

function getDisposableDomainsSet(): Set<string> {
  if (cachedCombinedDomains) return cachedCombinedDomains;
  const combined = new Set<string>(DISPOSABLE_DOMAINS);
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const indexList = require('disposable-email-domains') as unknown;
    if (Array.isArray(indexList)) {
      for (const domain of indexList) {
        if (typeof domain === 'string' && domain) {
          combined.add(domain.toLowerCase());
        }
      }
    }
  } catch {
    // Fall back gracefully to the curated built-in set
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const wildcardList = require('disposable-email-domains/wildcard.json') as unknown;
    if (Array.isArray(wildcardList)) {
      for (const domain of wildcardList) {
        if (typeof domain === 'string' && domain) {
          combined.add(domain.toLowerCase());
        }
      }
    }
  } catch {
    // Optional wildcard list
  }
  cachedCombinedDomains = combined;
  return combined;
}

const SUSPICIOUS_KEYWORDS = [
  'mailinator',
  'guerrillamail',
  'tempmail',
  'temp-mail',
  'throwaway',
  '10minutemail',
  '20minutemail',
  'dispostable',
  'trashmail',
  'fakemail',
  'fakeinbox',
  'yopmail',
  'sharklasers',
  'getnada',
  'burnermail',
  'emailondeck',
  'mohmal',
  'crazymailing',
  '1secmail',
  'dropmail',
  'harakirimail',
  'inboxkitten',
] as const;

const DISPOSABLE_MX_HOST_FRAGMENTS = [
  'mailinator.com',
  'guerrillamail',
  'sharklasers.com',
  'yopmail.com',
  'trashmail.',
  'mail.tm',
  '1secmail.',
  'temp-mail.',
  'tempmail',
  'dispostable.com',
  'harakirimail.com',
  'getnada.com',
  'burnermail.io',
  'simplelogin.',
  'anonaddy.',
  'addy.io',
  'mozmail.com',
  'relay.firefox.com',
  'duck.com',
  'emailfake.com',
  'generator.email',
  'inboxkitten.com',
  'maildrop.cc',
  'mohmal.',
  'dropmail.me',
  'mailnesia.com',
  'mailsac.com',
  'tmailor.',
  'inboxes.com',
  'mail.td',
  'smailpro.',
  'emailnator.',
  'tempail.',
  'temporary-mail.net',
  'mail-temp.',
  'h-email.net',
  'txgx.org',
  'fakemail',
  'fviainboxes.',
  '10mail.org',
  'tmpmail.',
  'tempr.email',
] as const;

const PLUS_ALIAS_DOMAINS = new Set<string>([
  'gmail.com',
  'googlemail.com',
  'outlook.com',
  'hotmail.com',
  'live.com',
  'msn.com',
  'yahoo.com',
  'yahoo.co.in',
  'icloud.com',
  'me.com',
  'mac.com',
  'proton.me',
  'protonmail.com',
  'pm.me',
  'fastmail.com',
  'zoho.com',
  'zohomail.in',
]);

const RESERVED_TEST_DOMAINS = new Set<string>([
  'example.com',
  'example.org',
  'example.net',
  'localhost',
]);

const RESERVED_TEST_TLDS = ['.test', '.invalid', '.localhost', '.local'] as const;

export interface EmailDomainVerificationResult {
  ok: boolean;
  reason?: string;
}

const mxCheckCache = new LRUCache<string, EmailDomainVerificationResult>({
  max: 5_000,
  ttl: 6 * 60 * 60_000, // 6 hours
});

export function clearEmailDomainCacheForTests(): void {
  mxCheckCache.clear();
  remoteDisposableDomains.clear();
  remoteFeedsLoadedAt = 0;
  activeRemoteFeedLoad = null;
}

function extractRootDomain(hostname: string): string {
  const clean = hostname.trim().toLowerCase().replace(/\.$/, '');
  const parts = clean.split('.').filter(Boolean);
  if (parts.length <= 2) return clean;
  const twoPartSuffixes = new Set(['co.uk', 'co.in', 'org.uk', 'net.in', 'org.in', 'com.au', 'co.jp']);
  const lastTwo = parts.slice(-2).join('.');
  if (twoPartSuffixes.has(lastTwo) && parts.length >= 3) {
    return parts.slice(-3).join('.');
  }
  return lastTwo;
}

async function ensureLiveRemoteFeedsLoaded(): Promise<void> {
  if (process.env.NODE_ENV === 'test' || process.env.RISK_STAGING_LOCAL === '1') {
    return;
  }
  if (remoteFeedsLoadedAt > 0 && Date.now() - remoteFeedsLoadedAt < REMOTE_FEED_TTL_MS) {
    return;
  }
  if (activeRemoteFeedLoad) {
    return activeRemoteFeedLoad;
  }

  activeRemoteFeedLoad = (async () => {
    try {
      const merged = new Set<string>(remoteDisposableDomains);
      const responses = await Promise.allSettled(
        REMOTE_BLOCKLIST_FEEDS.map(async (url) => {
          const res = await fetch(url, { signal: AbortSignal.timeout(2200) });
          if (!res.ok) return '';
          return res.text();
        }),
      );
      let loadedAny = false;
      for (const r of responses) {
        if (r.status !== 'fulfilled' || !r.value) continue;
        loadedAny = true;
        for (const line of r.value.split(/\r?\n/)) {
          const clean = line.trim().toLowerCase();
          if (!clean || clean.startsWith('#') || TRUSTED_EMAIL_PROVIDERS.has(clean)) continue;
          merged.add(clean);
        }
      }
      if (loadedAny) {
        remoteDisposableDomains = merged;
        remoteFeedsLoadedAt = Date.now();
      }
    } catch {
      // Transient feed errors fail open cleanly
    } finally {
      activeRemoteFeedLoad = null;
    }
  })();

  return activeRemoteFeedLoad;
}

export function isSuspiciousGmailAliasTrick(email: string): boolean {
  const trimmed = (email || '').trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0) return false;
  const domain = trimmed.slice(atIndex + 1);
  if (domain !== 'gmail.com' && domain !== 'googlemail.com') return false;

  const localPart = trimmed.slice(0, atIndex);
  const baseLocal = localPart.split('+')[0];
  const dotSegments = baseLocal.split('.');
  const dotCount = dotSegments.length - 1;
  // Detect automated dot-injection generators (e.g. e.m.a.i.l.n.a.t.o.r@gmail.com)
  if (dotCount >= 4) return true;
  const singleCharDotSegments = dotSegments.filter((seg) => seg.length === 1).length;
  if (dotCount >= 3 && singleCharDotSegments >= 3) return true;
  return false;
}

export function isTestReservedEmailDomain(domain: string): boolean {
  const clean = domain.trim().toLowerCase();
  if (!clean) return false;
  if (RESERVED_TEST_DOMAINS.has(clean)) return true;
  return RESERVED_TEST_TLDS.some((tld) => clean.endsWith(tld));
}

function matchesDomainOrParent(domain: string, domainSet: Set<string>): boolean {
  if (domainSet.has(domain)) return true;
  const parts = domain.split('.');
  for (let i = 1; i < parts.length - 1; i++) {
    const parent = parts.slice(i).join('.');
    if (domainSet.has(parent)) return true;
  }
  return false;
}

export function isDisposableMxHost(exchange: string): boolean {
  const host = exchange.trim().toLowerCase().replace(/\.$/, '');
  if (!host) return false;
  if (DISPOSABLE_MX_HOST_FRAGMENTS.some((fragment) => host.includes(fragment))) {
    return true;
  }
  const mxRoot = extractRootDomain(host);
  if (TRUSTED_MX_ROOT_DOMAINS.has(mxRoot)) {
    return false;
  }
  return (
    matchesDomainOrParent(host, getDisposableDomainsSet()) ||
    matchesDomainOrParent(host, remoteDisposableDomains)
  );
}

/**
 * Normalizes Gmail dot/plus aliases and common sub-address (+tag) aliases to a canonical address
 * so a single mailbox cannot register repeated free/referral accounts.
 */
export function canonicalizeEmail(email: string): string {
  const trimmed = (email || '').trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex <= 0) return trimmed;

  let localPart = trimmed.slice(0, atIndex);
  let domain = trimmed.slice(atIndex + 1);

  if (domain === 'googlemail.com') {
    domain = 'gmail.com';
  }

  if (domain === 'gmail.com') {
    localPart = localPart.split('+')[0].replace(/\./g, '');
  } else if (PLUS_ALIAS_DOMAINS.has(domain)) {
    localPart = localPart.split('+')[0];
  }

  return `${localPart}@${domain}`;
}

export function supportsPlusAliasNormalization(domain: string): boolean {
  return PLUS_ALIAS_DOMAINS.has(domain.trim().toLowerCase());
}

/**
 * Checks whether an existing user already owns either the exact address or a canonical
 * dot/plus-tag alias (e.g. a.lice+1@gmail.com matching alice@gmail.com).
 */
export async function findExistingUserByCanonicalEmail(
  db: any,
  normalizedEmail: string,
): Promise<{ id: string; email?: string } | null> {
  const exact = await db.user.findUnique({ where: { email: normalizedEmail } });
  if (exact) return exact;

  const canonical = canonicalizeEmail(normalizedEmail);
  const atIndex = canonical.lastIndexOf('@');
  if (atIndex <= 0) return null;

  const canonicalLocal = canonical.slice(0, atIndex);
  const canonicalDomain = canonical.slice(atIndex + 1);
  if (!supportsPlusAliasNormalization(canonicalDomain)) {
    return null;
  }

  try {
    if (typeof db.$queryRaw !== 'function') {
      if (canonical !== normalizedEmail) {
        return await db.user.findUnique({ where: { email: canonical } });
      }
      return null;
    }

    const rows =
      canonicalDomain === 'gmail.com'
        ? await db.$queryRaw<Array<{ id: string; email: string }>>`
            SELECT id, email FROM users
            WHERE lower(split_part(email, '@', 2)) IN ('gmail.com', 'googlemail.com')
              AND replace(split_part(split_part(lower(email), '@', 1), '+', 1), '.', '') = ${canonicalLocal}
            LIMIT 1
          `
        : await db.$queryRaw<Array<{ id: string; email: string }>>`
            SELECT id, email FROM users
            WHERE lower(split_part(email, '@', 2)) = ${canonicalDomain}
              AND split_part(split_part(lower(email), '@', 1), '+', 1) = ${canonicalLocal}
            LIMIT 1
          `;
    return rows[0] ?? null;
  } catch {
    if (canonical !== normalizedEmail) {
      return await db.user.findUnique({ where: { email: canonical } }).catch(() => null);
    }
    return null;
  }
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return new Promise<T>((resolve, reject) => {
    const timer = setTimeout(() => {
      const err = new Error('DNS lookup timed out') as Error & { code?: string };
      err.code = 'ETIMEDOUT';
      reject(err);
    }, ms);
    promise.then(
      (value) => {
        clearTimeout(timer);
        resolve(value);
      },
      (err) => {
        clearTimeout(timer);
        reject(err);
      },
    );
  });
}

/**
 * Validates whether an email format conforms to standard syntax rules.
 */
export function isValidEmailFormat(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim();
  if (trimmed.length < 5 || trimmed.length > 254) return false;
  
  // Check basic RFC format
  if (!EMAIL_REGEX.test(trimmed)) return false;

  const parts = trimmed.split('@');
  if (parts.length !== 2) return false;
  
  const [localPart, domain] = parts;
  if (localPart.length === 0 || localPart.length > 64) return false;
  if (domain.length === 0 || domain.length > 255) return false;

  // Domain must have at least one dot and valid top-level domain
  const domainParts = domain.split('.');
  if (domainParts.length < 2) return false;
  const tld = domainParts[domainParts.length - 1];
  if (tld.length < 2 || !/^[a-zA-Z]{2,}$/.test(tld)) return false;

  return true;
}

/**
 * Checks whether an email domain belongs to known disposable/temporary mailbox services.
 */
export function isDisposableEmail(email: string): boolean {
  if (!email || typeof email !== 'string') return false;
  const trimmed = email.trim().toLowerCase();
  const atIndex = trimmed.lastIndexOf('@');
  if (atIndex === -1) return false;

  const domain = trimmed.slice(atIndex + 1).toLowerCase();
  if (!domain) return false;

  if (
    matchesDomainOrParent(domain, getEnvBlockedEmailDomains()) ||
    matchesDomainOrParent(domain, getDisposableDomainsSet()) ||
    matchesDomainOrParent(domain, remoteDisposableDomains)
  ) {
    return true;
  }

  for (const keyword of SUSPICIOUS_KEYWORDS) {
    if (domain.startsWith(keyword) || domain.includes(`.${keyword}.`) || domain.includes(`-${keyword}`)) {
      return true;
    }
  }

  return false;
}

export interface RemoteDisposableCheckResult {
  disposable: boolean;
  checked: boolean;
}

export interface VerifyEmailDomainOptions {
  skipDns?: boolean;
  skipRemote?: boolean;
  resolveMxFn?: (domain: string) => Promise<Array<{ exchange: string; priority: number }>>;
  checkRemoteFn?: (domain: string, mxHosts: string[]) => Promise<RemoteDisposableCheckResult>;
}

async function queryDebounceDisposable(domain: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://disposable.debounce.io/?email=${encodeURIComponent(`check@${domain}`)}`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { disposable?: boolean | string };
    if (data?.disposable === true || data?.disposable === 'true') return true;
    if (data?.disposable === false || data?.disposable === 'false') return false;
    return null;
  } catch {
    return null;
  }
}

async function queryMailcheckDisposable(domain: string): Promise<boolean | null> {
  try {
    const res = await fetch(`https://api.mailcheck.ai/domain/${encodeURIComponent(domain)}`, {
      signal: AbortSignal.timeout(2000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as { disposable?: boolean };
    if (typeof data?.disposable === 'boolean') return data.disposable;
    return null;
  } catch {
    return null;
  }
}

async function checkRemoteDisposableApis(domain: string, mxHosts: string[]): Promise<RemoteDisposableCheckResult> {
  const candidates = new Set<string>([domain]);
  for (const host of mxHosts) {
    const mxRoot = extractRootDomain(host);
    if (mxRoot && !TRUSTED_MX_ROOT_DOMAINS.has(mxRoot)) {
      candidates.add(mxRoot);
    }
  }

  const probes: Array<Promise<boolean | null>> = [];
  for (const target of Array.from(candidates).slice(0, 3)) {
    probes.push(queryDebounceDisposable(target));
  }
  probes.push(queryMailcheckDisposable(domain));

  const results = await Promise.all(probes);
  if (results.some((r) => r === true)) {
    return { disposable: true, checked: true };
  }
  if (results.some((r) => r === false)) {
    return { disposable: false, checked: true };
  }
  return { disposable: false, checked: false };
}

/**
 * Verifies an email domain via blocklists, cached live feeds, DNS MX + MX-root verification,
 * and real-time disposable-domain APIs (for unknown non-major domains).
 * Rejects disposable providers, bot-injected Gmail dot aliases, non-existent domains, Null MX (RFC 7505),
 * and domains whose MX mail servers belong to temp-mail infrastructure.
 * Fails open on transient DNS/HTTP network timeouts so real signups aren't blocked offline.
 */
export async function verifyEmailDomainDeliverable(
  email: string,
  options?: VerifyEmailDomainOptions,
): Promise<EmailDomainVerificationResult> {
  if (!isValidEmailFormat(email)) {
    return { ok: false, reason: 'Please enter a valid email address.' };
  }
  if (isDisposableEmail(email)) {
    return {
      ok: false,
      reason: 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.',
    };
  }
  if (isSuspiciousGmailAliasTrick(email)) {
    return {
      ok: false,
      reason: 'Please use your main permanent email address without disposable alias tricks.',
    };
  }

  const normalized = email.trim().toLowerCase();
  const domain = normalized.slice(normalized.lastIndexOf('@') + 1);
  const allowTestDomains = process.env.RISK_STAGING_LOCAL === '1' || process.env.NODE_ENV === 'test';

  if (isTestReservedEmailDomain(domain)) {
    if (allowTestDomains) {
      return { ok: true };
    }
    return {
      ok: false,
      reason: 'Please enter a real deliverable email address.',
    };
  }

  const isTrustedConsumerDomain = TRUSTED_EMAIL_PROVIDERS.has(domain);
  const disableRemote =
    options?.skipRemote === true ||
    (!options?.checkRemoteFn && (allowTestDomains || isTrustedConsumerDomain));

  if (!disableRemote && !options?.checkRemoteFn) {
    await ensureLiveRemoteFeedsLoaded();
    if (isDisposableEmail(email)) {
      return {
        ok: false,
        reason: 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.',
      };
    }
  }

  if (options?.skipDns && disableRemote) {
    return { ok: true };
  }

  const useDefaultResolver = !options?.resolveMxFn && !options?.checkRemoteFn;
  if (useDefaultResolver) {
    const cached = mxCheckCache.get(domain);
    if (cached) return cached;
  }

  const resolveMx = options?.resolveMxFn ?? ((target: string) => dns.resolveMx(target));
  let mxExchanges: string[] = [];

  if (!options?.skipDns) {
    try {
      const mxRecords = await withTimeout(resolveMx(domain), 2500);
      const activeRecords = (mxRecords ?? []).filter(
        (record) => record && record.exchange && record.exchange.trim() !== '.',
      );

      if (activeRecords.length === 0) {
        const result: EmailDomainVerificationResult = {
          ok: false,
          reason: 'This email domain cannot receive emails. Please use a valid permanent email address.',
        };
        if (useDefaultResolver) mxCheckCache.set(domain, result);
        return result;
      }

      if (activeRecords.some((record) => isDisposableMxHost(record.exchange))) {
        const result: EmailDomainVerificationResult = {
          ok: false,
          reason: 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.',
        };
        if (useDefaultResolver) mxCheckCache.set(domain, result);
        return result;
      }

      mxExchanges = activeRecords.map((r) => r.exchange);
    } catch (err: any) {
      const code = String(err?.code || '').toUpperCase();
      if (['ENOTFOUND', 'ENODATA', 'NOTFOUND'].includes(code)) {
        const result: EmailDomainVerificationResult = {
          ok: false,
          reason: 'Email domain does not exist or cannot receive emails. Check for typos and try again.',
        };
        if (useDefaultResolver) mxCheckCache.set(domain, result);
        return result;
      }
      // Transient DNS failures continue gracefully
    }
  }

  if (!disableRemote) {
    const checkRemote = options?.checkRemoteFn ?? checkRemoteDisposableApis;
    const remote = await checkRemote(domain, mxExchanges);
    if (remote.disposable) {
      const result: EmailDomainVerificationResult = {
        ok: false,
        reason: 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.',
      };
      if (useDefaultResolver) mxCheckCache.set(domain, result);
      return result;
    }
    if (!remote.checked) {
      return { ok: true };
    }
  }

  const result: EmailDomainVerificationResult = { ok: true };
  if (useDefaultResolver) mxCheckCache.set(domain, result);
  return result;
}

/**
 * Full email validation: format check + disposable check.
 * Returns null if valid, or an error message string if invalid.
 */
export function validateEmail(email: string): string | null {
  if (!email || !email.trim()) {
    return 'Email address is required.';
  }
  if (!isValidEmailFormat(email)) {
    return 'Please enter a valid email address.';
  }
  if (isDisposableEmail(email)) {
    return 'Temporary or disposable email addresses are not permitted. Please use a permanent email address.';
  }
  return null;
}
