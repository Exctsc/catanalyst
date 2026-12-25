// Small signs in one hand, drawn in a 24×24 box with the colour of the text round them.
// They stand where emoji stood: those look different on every phone.
const line = { fill: 'none', stroke: 'currentColor', strokeWidth: 2.2, strokeLinecap: 'round', strokeLinejoin: 'round' };

const SIGNS = {
  moon: <path d="M20.4,14.2A8.8,8.8 0 1 1 9.8,3.6A7,7 0 0 0 20.4,14.2Z" fill="currentColor" />,
  sun: <><circle cx={12} cy={12} r={4.6} fill="currentColor" /><path d="M12,2.4V4.6M12,19.4V21.6M2.4,12H4.6M19.4,12H21.6M5.2,5.2L6.8,6.8M17.2,17.2L18.8,18.8M5.2,18.8L6.8,17.2M17.2,6.8L18.8,5.2" {...line} /></>,
  cards: <><rect x={3} y={5.5} width={10.5} height={15} rx={2} transform="rotate(-9 8 13)" fill="currentColor" opacity={0.5} /><rect x={9.5} y={3.5} width={11} height={16} rx={2} transform="rotate(7 15 11)" fill="currentColor" /></>,
  army: <><path d="M12,2.2L20,5V11.4C20,16.6 16.6,20 12,22C7.4,20 4,16.6 4,11.4V5Z" fill="currentColor" /><path d="M12,6V16.4M8.6,9.4H15.4" fill="none" stroke="var(--g-panel, #fff)" strokeWidth={2.2} strokeLinecap="round" /></>,
  road: <><path d="M8.6,2.5H15.4L21.5,21.5H2.5Z" fill="currentColor" /><path d="M12,4.6V7.4M12,10.4V13.6M12,16.8V20.4" stroke="var(--g-panel, #fff)" strokeWidth={2} strokeLinecap="round" /></>,
  trophy: <><path d="M6.5,3H17.5V9.5A5.5,5.5 0 0 1 6.5,9.5Z" fill="currentColor" /><path d="M6.5,5H3.4C3.4,9 5,11 7.6,11.2M17.5,5H20.6C20.6,9 19,11 16.4,11.2" {...line} strokeWidth={1.8} /><path d="M10.8,14H13.2V17.4H16.4V21H7.6V17.4H10.8Z" fill="currentColor" /></>,
  sword: <><path d="M20.5,3.5L19.6,8.2L10.2,17.6L6.4,13.8L15.8,4.4Z" fill="currentColor" /><path d="M4.6,12.8L11.2,19.4M6.6,17.4L3.4,20.6" {...line} strokeWidth={2.6} /></>,
  wheat: <><path d="M12,22V9" {...line} strokeWidth={1.9} /><path d="M12,2.4C14,4.6 14,6.6 12,8.6C10,6.6 10,4.6 12,2.4ZM11.2,13.4C8.2,13.2 6.6,11.8 6.2,8.8C9.2,9 10.8,10.4 11.2,13.4ZM12.8,13.4C15.8,13.2 17.4,11.8 17.8,8.8C14.8,9 13.2,10.4 12.8,13.4ZM11.2,19C8.2,18.8 6.6,17.4 6.2,14.4C9.2,14.6 10.8,16 11.2,19ZM12.8,19C15.8,18.8 17.4,17.4 17.8,14.4C14.8,14.6 13.2,16 12.8,19Z" fill="currentColor" /></>,
  hammer: <path d="M3.4,8.8L9.6,2.6L14.6,4.6L12.4,6.8L21.4,17.6L17.6,21.4L6.8,12.4L5.8,13.4L6.6,10.6Z" fill="currentColor" />,
  crown: <path d="M3,7L7.6,11L12,4L16.4,11L21,7L19.2,17H4.8ZM4.8,18.6H19.2V21H4.8Z" fill="currentColor" />,
  dice: <><rect x={3} y={3} width={18} height={18} rx={4} fill="currentColor" /><g fill="var(--g-panel, #fff)"><circle cx={8} cy={8} r={1.9} /><circle cx={16} cy={8} r={1.9} /><circle cx={12} cy={12} r={1.9} /><circle cx={8} cy={16} r={1.9} /><circle cx={16} cy={16} r={1.9} /></g></>,
  thief: <path d="M4,22C4.4,15.8 6.4,13 8,11C7.6,6.4 9.4,3 12.6,2C15.6,3.4 17,6.6 16.2,11C18.2,13.4 19.8,16.4 20,22ZM9.4,9.8C10.8,11.4 13.8,11.4 14.8,9.8C14.8,7.4 13.8,6 12.2,6S9.6,7.4 9.4,9.8Z" fill="currentColor" fillRule="evenodd" />,
  flag: <><path d="M5,2.5V21.5" {...line} /><path d="M6.5,4H20L16.6,8.8L20,13.6H6.5Z" fill="currentColor" /></>,
  search: <><circle cx={10.4} cy={10.4} r={6.6} {...line} strokeWidth={2.6} /><path d="M15.4,15.4L21,21" {...line} strokeWidth={3} /></>,
  sound: <><path d="M3,9H7L12.4,4.2V19.8L7,15H3Z" fill="currentColor" /><path d="M15.6,8.6A5,5 0 0 1 15.6,15.4M18.2,5.8A9,9 0 0 1 18.2,18.2" {...line} /></>,
  mute: <><path d="M3,9H7L12.4,4.2V19.8L7,15H3Z" fill="currentColor" /><path d="M16,9.2L21.4,14.8M21.4,9.2L16,14.8" {...line} /></>,
  first: <path d="M4,5H6.6V19H4ZM20,5V19L8.4,12Z" fill="currentColor" />,
  back: <path d="M17.5,4.5V19.5L6,12Z" fill="currentColor" />,
  on: <path d="M6.5,4.5V19.5L18,12Z" fill="currentColor" />,
  last: <path d="M20,5H17.4V19H20ZM4,5V19L15.6,12Z" fill="currentColor" />,
  play: <path d="M7,3.8V20.2L20,12Z" fill="currentColor" />,
  camera: <path d="M9,4H15L16.6,6.6H20.5V19.5H3.5V6.6H7.4ZM12,8.8A4,4 0 1 0 12,16.8A4,4 0 1 0 12,8.8Z" fill="currentColor" fillRule="evenodd" />,
  folder: <path d="M3,5H9.6L12,7.6H21V19.5H3Z" fill="currentColor" />,
  pause: <path d="M6,4.5H10.2V19.5H6ZM13.8,4.5H18V19.5H13.8Z" fill="currentColor" />,
  expand: <path d="M9,3.5H3.5V9M15,3.5H20.5V9M9,20.5H3.5V15M15,20.5H20.5V15" {...line} strokeWidth={2.4} />,
  pencil: <path d="M4,20L5.2,15.2L15.4,5L19,8.6L8.8,18.8ZM16.8,3.6L18,2.4L21.6,6L20.4,7.2Z" fill="currentColor" />,
  link: <path d="M10,14A4,4 0 0 0 15.6,14L19.2,10.4A4,4 0 0 0 13.6,4.8L12.4,6M14,10A4,4 0 0 0 8.4,10L4.8,13.6A4,4 0 0 0 10.4,19.2L11.6,18" {...line} />,
  swap: <path d="M4,8.5H19M15,4.5L19,8.5L15,12.5M20,15.5H5M9,11.5L5,15.5L9,19.5" {...line} strokeWidth={2.4} />,
  undo: <path d="M4,9H14A5.5,5.5 0 0 1 14,20H8M8.4,4.4L4,9L8.4,13.6" {...line} strokeWidth={2.4} />,
  note: <path d="M3,4H21V16.5H11L6.5,21V16.5H3Z" fill="currentColor" />,
  people: <><circle cx={8.4} cy={8} r={4} fill="currentColor" /><path d="M1.6,20.5C1.6,15.6 4.6,13.4 8.4,13.4S15.2,15.6 15.2,20.5Z" fill="currentColor" /><path d="M15.4,4.4A3.9,3.9 0 0 1 15.4,11.8M17.4,13.8C20.4,14.6 22.2,16.8 22.4,20.5" {...line} /></>,
  menu: <path d="M4,6.5H20M4,12H20M4,17.5H20" {...line} strokeWidth={2.6} />,
  close: <path d="M5.5,5.5L18.5,18.5M18.5,5.5L5.5,18.5" {...line} strokeWidth={2.8} />,
  check: <path d="M4.5,12.6L9.8,18L19.5,6.6" {...line} strokeWidth={3} />,
  wait: <path d="M6,3H18M6,21H18M7.4,3.4C7.4,9 16.6,15 16.6,20.6M16.6,3.4C16.6,9 7.4,15 7.4,20.6" {...line} />,
  fork: <path d="M3,12H8C12,12 11,5 16,5H20M8,12C12,12 11,19 16,19H20" {...line} strokeWidth={2.6} />,
  hex: <><path d="M12,1.8L20.8,6.9V17.1L12,22.2L3.2,17.1V6.9Z" fill="currentColor" opacity={0.28} /><path d="M12,1.8L20.8,6.9V17.1L12,22.2L3.2,17.1V6.9Z" {...line} strokeWidth={2} /><path d="M5,16L9.4,8.6L12.6,13.6L14.4,11L18.6,16.6" fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" /></>,
};

// `label`: what it says to someone who cannot see it; without one it is only decoration.
export default function Icon({ name, size = '1.15em', label }) {
  return (
    <svg className="g-icon" width={size} height={size} viewBox="0 0 24 24" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      {label && <title>{label}</title>}
      {SIGNS[name]}
    </svg>
  );
}
