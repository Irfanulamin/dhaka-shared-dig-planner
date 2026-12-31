/** Two pictures from the same road block as on the front page. The road that ends, and the road with a broken pipe. */

const Cone = ({ x, y }: { x: number; y: number }) => (
  <g transform={`translate(${x} ${y})`}>
    <path d="M-25 2-15-7H25L15 2z" fill="#0f2f20" /><path d="M-25 2H15V8H-25zM15 2 25-7V-1L15 8z" fill="#0c2318" />
    <path d="M-15-2-3-52H3L15-2Q0 4-15-2z" fill="#a7e49e" />
    <path d="M-11.2-18-7.6-33H7.6L11.2-18Q0-13-11.2-18z" fill="#fff" />
  </g>
);

/** A barrier with a word on its board. */
const Barrier = ({ x, y, word }: { x: number; y: number; word: string }) => (
  <g transform={`translate(${x} ${y})`}>
    {[26, 184].map((at) => <g key={at}><path d={`M${at} -128V0`} stroke="#0f2f20" strokeWidth="11" strokeLinecap="round" /><path d={`M${at - 17} 3 ${at + 17}-3`} stroke="#0f2f20" strokeWidth="9" strokeLinecap="round" /></g>)}
    <rect y="-124" width="210" height="68" rx="9" fill="#fff" />
    <text x="105" y="-73" textAnchor="middle" fontSize="52" fontWeight="700" letterSpacing="2" fill="#16402c" style={{ fontFamily: "var(--font-sans), sans-serif" }}>{word}</text>
    <clipPath id="barrier-low"><rect y="-46" width="210" height="24" rx="7" /></clipPath>
    <g clipPath="url(#barrier-low)"><path d="M0-46H210V-22H0z" fill="#fff" />{[-6, 36, 78, 120, 162, 204].map((at) => <path key={at} d={`M${at} -22l22-24h20l-22 24z`} fill="#71d561" />)}</g>
    {[26, 184].map((at, i) => <circle key={at} cx={at} cy="-137" r="10" fill="#d3f3cf" stroke="#0f2f20" strokeWidth="4" className="lamp" style={{ animationDelay: `${i * 0.5}s` }} />)}
  </g>
);

export const RoadEnds = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 720 470" fill="none" role="img" aria-label="A road that breaks off behind a barrier with the number 404" className={className}>
    {/* The piece that broke away, a little lower. */}
    <g transform="translate(22 26)">
      <path d="M532 230 552 206 566 196 590 172 602 166 640 128H690L570 230z" fill="#16402c" />
      <path d="M570 230 690 128V338L570 440z" fill="#28572f" /><path d="M532 230H570V440H512L520 398 508 352 524 306 514 268z" fill="#326c3a" />
      <path d="M532 230H570V246H527zM570 230 690 128V144L570 246z" fill="#0f2f20" />
    </g>
    {/* The broken side lies in the dark. */}
    <path d="M442 230 462 206 484 192 500 170 524 156 548 128V330L520 352 498 380 470 398 430 440 418 396 434 350 420 300 436 262z" fill="#0c2318" />
    <path d="M30 230 150 128H548L524 156 500 170 484 192 462 206 442 230z" fill="#16402c" />
    <path d="M30 230H442L436 262 420 300 434 350 418 396 430 440H30z" fill="#326c3a" />
    <path d="M30 230H442L439 246H30z" fill="#0f2f20" />
    <path d="M118 155H510" stroke="#fff" strokeWidth="5" strokeDasharray="34 24" />
    <Barrier x={196} y={212} word="404" />
  </svg>
);

const HOLE = 236, AT = 172;
export const PipeBroke = ({ className }: { className?: string }) => (
  <svg viewBox="0 0 720 470" fill="none" role="img" aria-label="A road cut open, with a broken water pipe below it" className={className}>
    <path d="M30 230 150 128H690L570 230z" fill="#16402c" /><path d="M570 230 690 128V338L570 440z" fill="#28572f" /><path d="M30 230H570V440H30z" fill="#326c3a" />
    <path d="M30 230H570V246H30zM570 230 690 128V144L570 246z" fill="#0f2f20" />
    <path d="M118 155H660" stroke="#fff" strokeWidth="5" strokeDasharray="34 24" />
    <g transform={`translate(${AT} 0)`}>
      <path d={`M0 230 58 181H${HOLE + 58}L${HOLE} 230V400H0z`} fill="#0c2318" /><path d={`M0 400 58 351H${HOLE}V400z`} fill="#1c4a30" /><path d="M0 230 58 181V351L0 400z" fill="#07170f" />
      {/* The two ends of the pipe no longer meet. */}
      <path d="M28 330 96 338" stroke="#a7e49e" strokeWidth="34" /><path d="M150 341 236 325V359L156 375z" fill="#a7e49e" />
      <path d="M94 319 104 326 98 337 107 346 95 356" fill="#a7e49e" /><path d="M153 340 142 348 149 357 140 366 156 376" fill="#a7e49e" />
      <path d="M28 322 95 330M152 349 236 333" stroke="#fff" strokeWidth="5" opacity="0.65" />
      <path d="M62 392Q82 374 122 376 176 372 200 390L192 400H70z" fill="#d3f3cf" />
      {/* Water. */}
      <g fill="none" stroke="#fff" strokeLinecap="round" strokeWidth="9" className="spray"><path d="M122 336Q118 250 82 214" /><path d="M126 334Q128 236 128 172" /><path d="M131 336Q138 256 180 222" /></g>
      <g fill="#fff" className="spray" style={{ animationDelay: "0.3s" }}><circle cx="66" cy="206" r="7" /><circle cx="128" cy="146" r="8" /><circle cx="198" cy="214" r="7" /><circle cx="100" cy="184" r="5" /><circle cx="158" cy="186" r="5" /></g>
    </g>
    <Cone x={118} y={206} /><Cone x={508} y={206} />
  </svg>
);
