/**
 * Works out + - * / % ^ and parentheses, where % is the remainder. Throws an
 * error a model can act on. Not eval, because the expression comes from a model.
 *
 * One function per precedence level, loosest first. Each calls the next, so
 * what binds tighter is worked out first.
 */
export function calculate(expression: string): number {
  const tokens = expression.match(/\d*\.?\d+|\S/g) ?? [];
  let next = 0;

  /** Takes the next token if it is one of these. */
  function take(...operators: string[]): string | undefined {
    return operators.includes(tokens[next]) ? tokens[next++] : undefined;
  }

  // + and -, from left to right.
  function sum(): number {
    let left = product();
    for (let operator; (operator = take("+", "-"));) {
      const right = product();
      left = operator === "+" ? left + right : left - right;
    }
    return left;
  }

  // * / and %, from left to right.
  function product(): number {
    let left = signed();
    for (let operator; (operator = take("*", "/", "%"));) {
      const right = signed();
      if (operator === "*") left *= right;
      else if (operator === "/") left /= right;
      else left %= right;
    }
    return left;
  }

  // A leading minus. Looser than ^, so -2 ^ 2 is -4.
  function signed(): number {
    return take("-") ? -signed() : power();
  }

  // ^, from right to left. The exponent may have a minus: 2 ^ -1.
  function power(): number {
    const base = value();
    return take("^") ? base ** signed() : base;
  }

  // A number, or a whole expression in parentheses.
  function value(): number {
    if (take("(")) {
      const inner = sum();
      if (!take(")")) throw new Error("A ) is missing");
      return inner;
    }
    const token = tokens[next++];
    if (token === undefined) throw new Error("The expression is incomplete");
    if (!/\d/.test(token)) throw new Error(`Unexpected "${token}"`);
    return Number(token);
  }

  const result = sum();
  if (next < tokens.length) throw new Error(`Unexpected "${tokens[next]}"`);
  if (!Number.isFinite(result)) {
    throw new Error("The result is not a finite number");
  }
  if (Number.isInteger(result)) {
    if (Number.isSafeInteger(result)) return result + 0;
    throw new Error("The result is too large to be exact");
  }
  // Drops floating point noise: 0.1 + 0.2 is 0.3.
  return Number(result.toPrecision(15));
}
