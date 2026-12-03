/* PCdex: Renderiza la identidad visual compartida de PCdex. */
type BrandProps = { variant?: 'full' | 'icon' }

/** Renderiza el logo horizontal o el isotipo de PCdex. */
export default function Brand({ variant = 'full' }: BrandProps) {
 const icon = variant === 'icon'
 return <div className={`auth-brand ${icon ? 'auth-brand-icon-wrap' : ''}`}>
  <img
   className={icon ? 'auth-brand-icon' : 'auth-brand-full'}
   src={icon ? '/logo-pcdex-icon.png' : '/logo-full-pcdex-transparente.png'}
   alt="PCdex"
  />
 </div>
}
