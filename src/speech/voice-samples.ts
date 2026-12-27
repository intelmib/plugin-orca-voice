// Frase do botão "Ouvir exemplo", na língua da voz. Português e inglês vêm dos catálogos de texto.
import { messagesFor } from '../i18n'

const SAMPLES: Record<string, string> = {
  ca: 'Hola, aquesta és la meva veu.',
  cs: 'Dobrý den, toto je můj hlas.',
  da: 'Hej, dette er min stemme.',
  de: 'Hallo, das ist meine Stimme.',
  el: 'Γεια σας, αυτή είναι η φωνή μου.',
  es: 'Hola, esta es mi voz.',
  fi: 'Hei, tämä on minun ääneni.',
  fr: 'Bonjour, voici ma voix.',
  hi: 'नमस्ते, यह मेरी आवाज़ है।',
  hu: 'Jó napot, ez az én hangom.',
  id: 'Halo, ini suara saya.',
  it: 'Ciao, questa è la mia voce.',
  ko: '안녕하세요, 제 목소리입니다.',
  nl: 'Hallo, dit is mijn stem.',
  no: 'Hei, dette er stemmen min.',
  pl: 'Dzień dobry, to jest mój głos.',
  ro: 'Bună ziua, aceasta este vocea mea.',
  ru: 'Здравствуйте, это мой голос.',
  st: 'Dumela, lena ke lentswe la ka.',
  sv: 'Hej, det här är min röst.',
  tn: 'Dumela, le ke lentswe la me.',
  tr: 'Merhaba, bu benim sesim.',
  uk: 'Добрий день, це мій голос.',
  vi: 'Xin chào, đây là giọng nói của tôi.',
  xh: 'Molo, eli lilizwi lam.',
  zh: '你好，这是我的声音。'
}
// Sem frase escrita para o idioma, a voz conta: cada uma lê os números na própria língua
// (menos `st`, `tn` e `xh`, que não leem algarismos e por isso têm frase acima).
const NUMBERS = '1, 2, 3, 4, 5, 6, 7, 8, 9, 10.'

export function sampleText(name: string, language: string | null): string {
  if (!language || language === 'en' || language === 'pt') return messagesFor(language ?? undefined).sample(name)
  return SAMPLES[language] ?? NUMBERS
}
