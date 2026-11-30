// Icebreakers for the café's tables: the room's clock picks one per table every 15 minutes, so everyone
// at a table reads the same question without a message from the server. Pure (the tests import it).
// In Portuguese, like the capybara's lines: they are for the people at the table to answer.

export const QUESTION_MS = 15 * 60_000;

export const QUESTIONS = [
  "No que você tá trabalhando hoje?",
  "Qual música te ajuda a focar?",
  "Café ou chá? E como você toma?",
  "O que você aprendeu essa semana?",
  "Qual foi a melhor coisa do seu dia até agora?",
  "Se pudesse trabalhar de qualquer lugar do mundo, onde seria?",
  "Qual projeto pessoal você queria tirar do papel?",
  "Qual hábito mais te ajudou a render?",
  "Qual é o seu lanche oficial de estudo?",
  "Que livro, série ou jogo você recomendaria pra essa mesa?",
  "Manhã ou madrugada: quando você rende mais?",
  "Qual ferramenta você não vive sem?",
  "Qual foi o último bug (ou problema) que te fez rir de nervoso?",
  "O que você faz pra descansar a cabeça numa pausa?",
  "Qual era a sua profissão dos sonhos quando criança?",
  "Qual é a sua tradição de fim de ano favorita?",
  "Que meta você quer cumprir até o fim do ano?",
  "Qual lugar te traz paz?",
  "Qual foi a última coisa que te deixou orgulhoso?",
  "Se esse café tivesse um prato da casa, qual seria?",
  "Qual o melhor conselho que você já recebeu?",
  "Que habilidade você queria aprender de um dia pro outro?",
  "Qual trilha sonora combina com o seu dia hoje?",
  "Você prefere estudar em silêncio ou com barulhinho?",
  "Qual foi a viagem mais marcante que você já fez?",
  "Que comida te lembra a sua casa?",
  "Qual tecnologia te impressionou recentemente?",
  "O que te fez sorrir hoje?",
  "Se pudesse jantar com qualquer pessoa, quem seria?",
  "Qual é o seu cantinho favorito pra trabalhar?",
  "Que mania de trabalho você tem que ninguém entende?",
  "Qual o melhor presente que você já ganhou?",
  "Que conquista pequena você quer comemorar hoje?",
  "Que pergunta você faria pra todo mundo dessa mesa?",
  "Que podcast ou canal você indica?",
  "Como você se organiza: lista, app ou caos?",
  "Qual estação do ano combina mais com você?",
  "Que prato você cozinha melhor?",
  "O que você faria com uma hora extra no dia?",
  "Qual é o seu lofi favorito pra relaxar?",
];

const STEP = 17; // coprime with the list's length: every question comes round before one repeats
const SPREAD = 13; // between neighbouring tables: three tables never land on the same one

/** @param {number} table 0..2 @param {number} now the room's clock (ms) @returns {string} */
export function questionFor(table, now) {
  const n = QUESTIONS.length;
  const w = Math.floor(now / QUESTION_MS);
  return QUESTIONS[(((w * STEP + table * SPREAD) % n) + n) % n];
}
