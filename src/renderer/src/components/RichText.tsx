import { Fragment } from 'react'
import { tokenize } from './tokenize'

export default function RichText({ text }: { text: string }): React.JSX.Element {
  return (
    <>
      {tokenize(text).map((t, i) => {
        switch (t.type) {
          case 'bold':
          case 'sq':
            return (
              <b key={i} className="font-extrabold">
                {t.text}
              </b>
            )
          case 'under':
            return (
              <span key={i} className="rt-under">
                {t.text}
              </span>
            )
          case 'san':
            return (
              <span key={i} className="rt-san">
                {t.text}
              </span>
            )
          default:
            return <Fragment key={i}>{t.text}</Fragment>
        }
      })}
    </>
  )
}
