// DOM references
const mainDisplay = document.getElementById("main-display");
const subDisplay = document.getElementById("sub-display");
const keypad = document.getElementById("keypad");
const themeToggleBtn = document.getElementById("theme-toggle");
const historyList = document.getElementById("history-list");
const clearHistoryBtn = document.getElementById("clear-history");

// Calculator state
let expression = "";
let lastResult = null;
let history = []; // {expr, result}

// ---------- Display helpers ----------

function updateMain(content) {
  mainDisplay.textContent = content || "0";
}

function showError(message = "Error") {
  mainDisplay.textContent = message;
  mainDisplay.classList.add("error");

  setTimeout(() => {
    mainDisplay.classList.remove("error");
    expression = "";
    updateMain("0");
    subDisplay.textContent = "";
  }, 500);
}

function clearAll() {
  expression = "";
  lastResult = null;
  updateMain("0");
  subDisplay.textContent = "";
}

// Delete last character
function deleteLast() {
  if (!expression) {
    updateMain("0");
    return;
  }
  expression = expression.slice(0, -1);
  updateMain(expression || "0");
}

// Add character to expression with simple validation
function addToExpression(char) {
  const ops = "+-*/";
  const lastChar = expression.slice(-1);

  // avoid two operators in a row (except leading minus)
  if (ops.includes(char)) {
    if (expression === "" && char !== "-") return;
    if (ops.includes(lastChar)) {
      expression = expression.slice(0, -1) + char;
      updateMain(expression);
      return;
    }
  }

  // avoid two dots in same number
  if (char === ".") {
    const parts = expression.split(/[-+*/()]/);
    const lastPart = parts[parts.length - 1];
    if (lastPart.includes(".")) return;
  }

  expression += char;
  updateMain(expression);
}

// ---------- Parsing & evaluation (no eval) ----------

function tokenize(expr) {
  const tokens = [];
  const regex = /\d*\.?\d+|[+\-*/()]/g;
  let match;
  while ((match = regex.exec(expr)) !== null) {
    tokens.push(match[0]);
  }
  return tokens;
}

function toRPN(tokens) {
  const output = [];
  const ops = [];
  const prec = { "+": 1, "-": 1, "*": 2, "/": 2 };

  tokens.forEach((t) => {
    if (!isNaN(t)) {
      output.push(t);
    } else if ("+-*/".includes(t)) {
      while (
        ops.length &&
        "+-*/".includes(ops[ops.length - 1]) &&
        prec[ops[ops.length - 1]] >= prec[t]
      ) {
        output.push(ops.pop());
      }
      ops.push(t);
    } else if (t === "(") {
      ops.push(t);
    } else if (t === ")") {
      while (ops.length && ops[ops.length - 1] !== "(") {
        output.push(ops.pop());
      }
      if (!ops.length) throw new Error("Mismatched parentheses");
      ops.pop();
    }
  });

  while (ops.length) {
    const op = ops.pop();
    if (op === "(" || op === ")") throw new Error("Mismatched parentheses");
    output.push(op);
  }

  return output;
}

function evalRPN(rpnTokens) {
  const stack = [];
  rpnTokens.forEach((t) => {
    if (!isNaN(t)) {
      stack.push(parseFloat(t));
    } else if ("+-*/".includes(t)) {
      if (stack.length < 2) throw new Error("Invalid expression");
      const b = stack.pop();
      const a = stack.pop();
      let res;
      switch (t) {
        case "+": res = a + b; break;
        case "-": res = a - b; break;
        case "*": res = a * b; break;
        case "/":
          if (b === 0) throw new Error("Division by zero");
          res = a / b;
          break;
      }
      stack.push(res);
    }
  });

  if (stack.length !== 1) throw new Error("Invalid expression");
  return stack[0];
}

function evaluateExpression(expr) {
  if (!expr) return 0;
  const tokens = tokenize(expr);
  if (!tokens.length) throw new Error("Empty expression");
  const rpn = toRPN(tokens);
  return evalRPN(rpn);
}

// ---------- History ----------

function addToHistory(expr, result) {
  history.unshift({ expr, result }); // latest first
  if (history.length > 20) history.pop(); // limit length
  renderHistory();
}

function renderHistory() {
  historyList.innerHTML = "";
  history.forEach((item, index) => {
    const li = document.createElement("li");
    li.className = "history-item";
    li.dataset.index = index;

    const exprSpan = document.createElement("span");
    exprSpan.className = "history-expr";
    exprSpan.textContent = item.expr + " =";

    const resSpan = document.createElement("span");
    resSpan.className = "history-result";
    resSpan.textContent = item.result;

    li.appendChild(exprSpan);
    li.appendChild(resSpan);
    historyList.appendChild(li);
  });
}

function clearHistory() {
  history = [];
  renderHistory();
}

// Reuse history item on click
historyList.addEventListener("click", (e) => {
  const item = e.target.closest(".history-item");
  if (!item) return;
  const index = item.dataset.index;
  const record = history[index];
  if (!record) return;

  expression = String(record.result);
  lastResult = record.result;
  subDisplay.textContent = record.expr + " =";
  updateMain(expression);
});

// ---------- Equal button handler ----------

function handleEqual() {
  try {
    const expr = expression || String(lastResult ?? "");
    if (!expr) return;

    const result = evaluateExpression(expr);
    if (!isFinite(result)) throw new Error("Not finite");

    subDisplay.textContent = expr + " =";
    expression = String(result);
    lastResult = result;
    updateMain(expression);

    addToHistory(expr, result);
  } catch (err) {
    showError("Error");
  }
}

// ---------- Theme toggle ----------

function setTheme(isDark) {
  document.body.classList.toggle("dark", isDark);
  const icon = themeToggleBtn.querySelector(".toggle-icon");
  const label = themeToggleBtn.querySelector(".toggle-label");
  if (isDark) {
    icon.textContent = "🌙";
    label.textContent = "Dark";
  } else {
    icon.textContent = "🌞";
    label.textContent = "Light";
  }
  // Optional: remember choice
  localStorage.setItem("calc-theme", isDark ? "dark" : "light");
}

// Load saved theme
const savedTheme = localStorage.getItem("calc-theme");
setTheme(savedTheme === "dark");

themeToggleBtn.addEventListener("click", () => {
  const currentlyDark = document.body.classList.contains("dark");
  setTheme(!currentlyDark);
});

// ---------- Button events (mouse) ----------

keypad.addEventListener("click", (e) => {
  const btn = e.target;
  if (!btn.classList.contains("key")) return;

  const action = btn.dataset.action;
  const value = btn.dataset.value;

  if (action === "clear") {
    clearAll();
  } else if (action === "delete") {
    deleteLast();
  } else if (action === "equal") {
    handleEqual();
  } else if (value) {
    addToExpression(value);
  }
});

// Clear history button
clearHistoryBtn.addEventListener("click", clearHistory);

// ---------- Keyboard handling ----------

window.addEventListener("keydown", (e) => {
  const key = e.key;

  if (/^[0-9]$/.test(key)) {
    addToExpression(key);
    return;
  }

  if (["+","-","*","/","(",")","."].includes(key)) {
    addToExpression(key);
    return;
  }

  if (key === "Enter" || key === "=") {
    e.preventDefault();
    handleEqual();
    return;
  }

  if (key === "Backspace") {
    e.preventDefault();
    deleteLast();
    return;
  }

  if (key === "Escape") {
    e.preventDefault();
    clearAll();
  }
});
