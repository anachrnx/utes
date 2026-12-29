// Adresa, která v prohlížeči otevře přesně ten útes, který v Node něco pokazil: npm run dev a otevřít.
// Semeno řídí náhodu i hodiny, skok přetočí čas po stejných krocích, takže ryby jsou na desetinu milimetru tam, kde byly v testu.
export const DEV = process.env.UTES_DEV || 'http://localhost:3000';
export const repro = ({ adresa = 'stav=0&dni=60', semeno = 1, skok = 0, sleduj = '', debug = 'vektory,stopa' }) =>
  `${DEV}/#semeno=${semeno}&${adresa}${skok > 0 ? `&skok=${+skok.toFixed(2)}` : ''}${sleduj === '' ? '' : `&sleduj=${sleduj}`}&debug=${debug}`;
