// A name set in handwritten script where every letter is its own element, so that
// home.css can animate the letters one after another (pop in, glow wave, dissolve).
// The name is shown to screen readers as one piece of text; the separate letters are hidden from them.
//
// Each letter gets --i (its position, 0, 1, 2 ...), which home.css turns into a delay.
export default function ScriptName({ text }) {
  let letterNumber = 0

  return (
    <h1 className="script-name" aria-label={text}>
      {text.split(' ').map((word, wordIndex) => (
        // A word is kept in one piece, so the name never breaks in the middle of a word.
        <span key={wordIndex} className="script-word" aria-hidden="true">
          {[...word].map((letter) => {
            const index = letterNumber++
            return (
              <span key={index} className="script-letter" style={{ '--i': index }}>
                <span>{letter}</span>
              </span>
            )
          })}
        </span>
      ))}
    </h1>
  )
}
