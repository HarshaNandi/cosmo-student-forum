export function parseQuizImport(text) {
  let raw
  try {
    raw = JSON.parse(text.replace(/^\uFEFF/, ''))
  } catch {
    throw new Error('The file does not contain valid JSON.')
  }
  const questions = Array.isArray(raw) ? raw : raw?.questions
  if (!Array.isArray(questions) || questions.length < 1 || questions.length > 30) {
    throw new Error('Include an array of 1 to 30 questions.')
  }
  return questions.map((question, index) => {
    const fail = message => { throw new Error('Question ' + (index + 1) + ': ' + message) }
    const prompt = (question?.prompt ?? question?.question)
    if (typeof prompt !== 'string' || prompt.trim().length < 2 || prompt.trim().length > 500) {
      fail('Add question text between 2 and 500 characters.')
    }
    const choices = question.options ?? question.choices
    if (!Array.isArray(choices) || choices.length < 2 || choices.length > 6 ||
      choices.some(choice => typeof choice !== 'string' || !choice.trim() || choice.trim().length > 250)) {
      fail('Provide 2 to 6 text options, each up to 250 characters.')
    }
    const options = choices.map(choice => choice.trim())
    const answer = question.correct ?? question.correctIndex ?? question.correctAnswer ?? question.answer
    const matches = typeof answer === 'string' ? options.reduce((found, option, optionIndex) => {
      if (option === answer.trim()) found.push(optionIndex)
      return found
    }, []) : []
    const correct = Number.isInteger(answer) ? answer : matches.length === 1 ? matches[0] : -1
    if (correct < 0 || correct >= options.length) fail('Set the correct option using a zero-based index or its exact text.')
    return { prompt: prompt.trim(), options, correct }
  })
}
