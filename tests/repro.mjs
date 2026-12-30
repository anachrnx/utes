// An address that opens in the browser exactly the reef that broke something in Node: npm run dev and open it.
// The seed controls both randomness and the clock, jump moves time forward by the same steps, so the fish are within a tenth of a millimetre of where they were in the test.
export const DEV = process.env.UTES_DEV || 'http://localhost:3000';
export const repro = ({ address = 'state=0&days=60', seed = 1, jump = 0, follow = '', debug = 'vectors,trail' }) =>
  `${DEV}/#seed=${seed}&${address}${jump > 0 ? `&jump=${+jump.toFixed(2)}` : ''}${follow === '' ? '' : `&follow=${follow}`}&debug=${debug}`;
