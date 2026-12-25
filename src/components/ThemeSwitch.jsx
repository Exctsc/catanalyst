import { useTheme, pickTheme, other } from '../theme'
import { fetchAhead } from './artFiles'
import Icon from './Icons'

// Day or night. The pictures of the other one come first, but nobody waits long for them.
export default function ThemeSwitch({ label = false }) {
  const theme = useTheme(), next = other(theme), name = next === 'night' ? 'Night colours' : 'Day colours'
  const turn = async () => {
    await Promise.race([fetchAhead(next), new Promise(done => setTimeout(done, 600))])
    pickTheme(next)
  }
  return <button type="button" className={label ? 'g-btn' : 'g-round g-theme'} onClick={turn} title={name} aria-label={name}><Icon name={next === 'night' ? 'moon' : 'sun'} size={label ? 18 : 22} />{label && ` ${name}`}</button>
}
