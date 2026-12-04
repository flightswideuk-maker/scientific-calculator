'use strict';

(() => {
  const $ = (selector) => document.querySelector(selector);
  const mainDisplay = $('#mainDisplay');
  const equationDisplay = $('#equationDisplay');
  const previewDisplay = $('#previewDisplay');
  const angleToggle = $('#angleToggle');
  const angleLabel = $('#angleLabel');
  const displayMode = $('#displayMode');
  const memoryIndicator = $('#memoryIndicator');
  const historyList = $('#historyList');
  const historyStatus = $('#historyStatus');

  const FUNCTION_NAMES = new Set([
    'sin', 'cos', 'tan', 'asin', 'acos', 'atan', 'sqrt', 'ln', 'log', 'abs', 'exp'
  ]);

  let expression = '';
  let lastAnswer = null;
  let angleMode = 'DEG';
  let showingAnswer = false;
  let historyAvailable = false;

  class CalculatorError extends Error {}

  function formatNumber(value) {
    if (!Number.isFinite(value)) throw new CalculatorError('Result is outside the supported number range.');
    if (Object.is(value, -0)) value = 0;
    // Avoid long floating-point tails while preserving useful precision.
    return Number(value.toPrecision(12)).toString();
  }

  function tokenize(source) {
    const normalized = source
      .replace(/[×]/g, '*')
      .replace(/[÷]/g, '/')
      .replace(/[−]/g, '-')
      .replace(/[π]/g, 'pi')
      .replace(/\s+/g, '');

    const tokens = [];
    let i = 0;
    while (i < normalized.length) {
      const rest = normalized.slice(i);
      const numberMatch = rest.match(/^(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i);
      if (numberMatch) {
        const value = Number(numberMatch[0]);
        if (!Number.isFinite(value)) throw new CalculatorError('Invalid number.');
        tokens.push({ type: 'number', value });
        i += numberMatch[0].length;
        continue;
      }

      const identifierMatch = rest.match(/^[a-z]+/i);
      if (identifierMatch) {
        const name = identifierMatch[0].toLowerCase();
        if (name === 'pi' || name === 'e' || name === 'ans') {
          tokens.push({ type: 'constant', value: name });
        } else if (FUNCTION_NAMES.has(name)) {
          tokens.push({ type: 'function', value: name });
        } else {
          throw new CalculatorError(`Unknown function or constant: ${name}`);
        }
        i += identifierMatch[0].length;
        continue;
      }

      const char = normalized[i];
      if ('+-*/%^!()'.includes(char)) {
        tokens.push({ type: 'symbol', value: char });
        i += 1;
        continue;
      }
      throw new CalculatorError(`Invalid character: ${char}`);
    }

    // Support natural scientific notation such as 2π, 3(4 + 1), and 2sin(30).
    const expanded = [];
    const endsValue = (token) => token && (
      token.type === 'number' || token.type === 'constant' ||
      (token.type === 'symbol' && (token.value === ')' || token.value === '!'))
    );
    const startsValue = (token) => token && (
      token.type === 'number' || token.type === 'constant' || token.type === 'function' ||
      (token.type === 'symbol' && token.value === '(')
    );
    tokens.forEach((token, index) => {
      const previous = tokens[index - 1];
      if (index > 0 && endsValue(previous) && startsValue(token)) {
        expanded.push({ type: 'symbol', value: '*' });
      }
      expanded.push(token);
    });
    return expanded;
  }

  function evaluate(source) {
    const tokens = tokenize(source);
    if (tokens.length === 0) throw new CalculatorError('Enter an expression.');
    let position = 0;

    const peek = () => tokens[position];
    const take = (value) => {
      if (peek() && peek().value === value) {
        position += 1;
        return true;
      }
      return false;
    };
    const requireFinite = (value) => {
      if (!Number.isFinite(value)) throw new CalculatorError('Math error: check the input or function domain.');
      return value;
    };

    function parseExpression() {
      let value = parseTerm();
      while (peek() && (peek().value === '+' || peek().value === '-')) {
        const operator = tokens[position++].value;
        const right = parseTerm();
        value = operator === '+' ? value + right : value - right;
        requireFinite(value);
      }
      return value;
    }

    function parseTerm() {
      let value = parseUnary();
      while (peek() && ['*', '/', '%'].includes(peek().value)) {
        const operator = tokens[position++].value;
        const right = parseUnary();
        if ((operator === '/' || operator === '%') && right === 0) {
          throw new CalculatorError('Cannot divide by zero.');
        }
        if (operator === '*') value *= right;
        if (operator === '/') value /= right;
        if (operator === '%') value %= right;
        requireFinite(value);
      }
      return value;
    }

    function parseUnary() {
      if (take('+')) return parseUnary();
      if (take('-')) return -parseUnary();
      return parsePower();
    }

    function parsePower() {
      let value = parsePostfix();
      if (take('^')) {
        const exponent = parseUnary();
        value = Math.pow(value, exponent);
        requireFinite(value);
      }
      return value;
    }

    function parsePostfix() {
      let value = parsePrimary();
      while (take('!')) {
        if (value < 0 || !Number.isInteger(value) || value > 170) {
          throw new CalculatorError('Factorial requires an integer from 0 to 170.');
        }
        let result = 1;
        for (let n = 2; n <= value; n += 1) result *= n;
        value = result;
      }
      return value;
    }

    function parsePrimary() {
      const token = peek();
      if (!token) throw new CalculatorError('Incomplete expression.');

      if (token.type === 'number') {
        position += 1;
        return token.value;
      }
      if (token.type === 'constant') {
        position += 1;
        if (token.value === 'pi') return Math.PI;
        if (token.value === 'e') return Math.E;
        if (lastAnswer === null) throw new CalculatorError('There is no previous answer yet.');
        return lastAnswer;
      }
      if (token.type === 'function') {
        position += 1;
        if (!take('(')) throw new CalculatorError(`${token.value} needs parentheses.`);
        const argument = parseExpression();
        if (!take(')')) throw new CalculatorError('Missing closing parenthesis.');
        return applyFunction(token.value, argument);
      }
      if (take('(')) {
        const value = parseExpression();
        if (!take(')')) throw new CalculatorError('Missing closing parenthesis.');
        return value;
      }
      throw new CalculatorError('Unexpected operator or missing value.');
    }

    const result = parseExpression();
    if (position < tokens.length) {
      if (peek().value === ')') throw new CalculatorError('Unexpected closing parenthesis.');
      throw new CalculatorError('Check the expression.');
    }
    return requireFinite(result);
  }

  function applyFunction(name, value) {
    const toRadians = (number) => angleMode === 'DEG' ? number * Math.PI / 180 : number;
    const fromRadians = (number) => angleMode === 'DEG' ? number * 180 / Math.PI : number;
    let result;
    switch (name) {
      case 'sin': result = Math.sin(toRadians(value)); break;
      case 'cos': result = Math.cos(toRadians(value)); break;
      case 'tan': result = Math.tan(toRadians(value)); break;
      case 'asin': result = fromRadians(Math.asin(value)); break;
      case 'acos': result = fromRadians(Math.acos(value)); break;
      case 'atan': result = fromRadians(Math.atan(value)); break;
      case 'sqrt': result = Math.sqrt(value); break;
      case 'ln': result = Math.log(value); break;
      case 'log': result = Math.log10(value); break;
      case 'abs': result = Math.abs(value); break;
      case 'exp': result = Math.exp(value); break;
      default: throw new CalculatorError('Unsupported function.');
    }
    if (!Number.isFinite(result)) throw new CalculatorError('Math error: the value is outside this function’s domain.');
    return result;
  }

  function getPreview() {
    if (!expression.trim()) return '';
    try {
      return `= ${formatNumber(evaluate(expression))}`;
    } catch (_) {
      return '';
    }
  }

  function render() {
    mainDisplay.textContent = expression || '0';
    mainDisplay.scrollLeft = mainDisplay.scrollWidth;
    equationDisplay.textContent = showingAnswer ? equationDisplay.textContent : '';
    previewDisplay.textContent = showingAnswer ? ' ' : (getPreview() || ' ');
    angleLabel.textContent = angleMode;
    displayMode.textContent = angleMode === 'DEG' ? 'DEGREES' : 'RADIANS';
    angleToggle.setAttribute('aria-pressed', String(angleMode === 'RAD'));
    memoryIndicator.hidden = lastAnswer === null;
  }

  function clearEquation() {
    equationDisplay.textContent = '';
    showingAnswer = false;
  }

  function appendValue(value) {
    if (showingAnswer) {
      const isOperator = ['+', '−', '×', '÷', '%', '^', '!', ')'].includes(value);
      if (!isOperator) expression = '';
      clearEquation();
    }
    if (value === 'ANS') value = 'ans';
    if (value === '^2') value = '^2';
    expression += value;
    render();
  }

  function clearAll() {
    expression = '';
    clearEquation();
    previewDisplay.textContent = ' ';
    render();
  }

  function deleteLast() {
    if (showingAnswer) {
      clearEquation();
    }
    expression = expression.slice(0, -1);
    render();
  }

  function toggleSign() {
    if (!expression) {
      expression = '−';
    } else if (showingAnswer) {
      expression = formatNumber(-Number(expression));
      clearEquation();
    } else if (/[+−×÷%^]$/.test(expression)) {
      expression += '−';
    } else {
      expression = `−(${expression})`;
    }
    render();
  }

  function setHistoryMessage(message, isError = false) {
    historyStatus.textContent = message;
    historyStatus.classList.toggle('error', isError);
  }

  function formatDate(value) {
    const date = new Date(value.replace(' ', 'T') + (value.includes('Z') ? '' : 'Z'));
    if (Number.isNaN(date.getTime())) return value;
    return date.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
  }

  function renderHistory(items) {
    historyList.replaceChildren();
    if (!items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-history';
      empty.innerHTML = '<span class="history-empty-icon">↗</span><strong>No calculations yet</strong><span>Your results will appear here.</span>';
      historyList.append(empty);
      return;
    }
    items.forEach((item) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'history-item';
      button.title = 'Load this expression into the calculator';
      const expr = document.createElement('span');
      expr.className = 'history-expression';
      expr.textContent = item.expression;
      const result = document.createElement('span');
      result.className = 'history-result';
      result.textContent = `= ${item.result}`;
      const date = document.createElement('span');
      date.className = 'history-date';
      date.textContent = item.created_at ? formatDate(item.created_at) : 'Saved';
      button.append(expr, result, date);
      button.addEventListener('click', () => {
        expression = item.expression;
        clearEquation();
        render();
      });
      historyList.append(button);
    });
  }

  async function loadHistory() {
    try {
      const response = await fetch('api.php', { headers: { Accept: 'application/json' } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not load history.');
      historyAvailable = true;
      renderHistory(data.history || []);
      setHistoryMessage('Synced with MySQL database');
    } catch (error) {
      historyAvailable = false;
      setHistoryMessage(error.message || 'History backend is unavailable.', true);
      renderHistory([]);
    }
  }

  async function saveHistory(sourceExpression, result) {
    try {
      const response = await fetch('api.php', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: JSON.stringify({ expression: sourceExpression, result: formatNumber(result) })
      });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not save calculation.');
      historyAvailable = true;
      renderHistory(data.history || []);
      setHistoryMessage('Synced with MySQL database');
    } catch (error) {
      historyAvailable = false;
      setHistoryMessage('Result calculated, but history could not be saved.', true);
    }
  }

  async function clearHistory() {
    if (!window.confirm('Delete all saved calculations?')) return;
    try {
      const response = await fetch('api.php', { method: 'DELETE', headers: { Accept: 'application/json' } });
      const data = await response.json();
      if (!response.ok || !data.success) throw new Error(data.message || 'Could not clear history.');
      renderHistory([]);
      setHistoryMessage('History cleared');
    } catch (error) {
      setHistoryMessage(error.message || 'Could not clear history.', true);
    }
  }

  function calculate() {
    if (!expression.trim()) return;
    const sourceExpression = expression;
    try {
      const result = evaluate(sourceExpression);
      const formatted = formatNumber(result);
      lastAnswer = result;
      equationDisplay.textContent = `${sourceExpression} =`;
      expression = formatted;
      showingAnswer = true;
      render();
      saveHistory(sourceExpression, result);
    } catch (error) {
      previewDisplay.textContent = error.message || 'Invalid expression.';
      previewDisplay.style.color = 'var(--danger)';
      window.setTimeout(() => { previewDisplay.style.color = ''; }, 900);
    }
  }

  $('#keypad').addEventListener('click', (event) => {
    const button = event.target.closest('button');
    if (!button) return;
    const action = button.dataset.action;
    if (action === 'clear') return clearAll();
    if (action === 'delete') return deleteLast();
    if (action === 'calculate') return calculate();
    if (action === 'negate') return toggleSign();
    if (button.dataset.value) appendValue(button.dataset.value);
  });

  angleToggle.addEventListener('click', () => {
    angleMode = angleMode === 'DEG' ? 'RAD' : 'DEG';
    render();
  });
  $('#clearHistory').addEventListener('click', clearHistory);

  document.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.metaKey || event.altKey) return;
    const key = event.key;
    if (/^[0-9.]$/.test(key)) return appendValue(key);
    if (key === '+') return appendValue('+');
    if (key === '-') return appendValue('−');
    if (key === '*') return appendValue('×');
    if (key === '/') { event.preventDefault(); return appendValue('÷'); }
    if (key === '%') return appendValue('%');
    if (key === '^') return appendValue('^');
    if (key === '!') return appendValue('!');
    if (key === '(' || key === ')') return appendValue(key);
    if (key === 'Enter' || key === '=') { event.preventDefault(); return calculate(); }
    if (key === 'Backspace') { event.preventDefault(); return deleteLast(); }
    if (key === 'Escape') return clearAll();
  });

  render();
  loadHistory();
})();
