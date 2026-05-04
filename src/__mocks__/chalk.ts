// @ts-nocheck
// Mock chalk for tests

function chalk(text) {
  return text === undefined ? '' : String(text);
}

// Create a chainable object
const chainProto = {
  // When called as a function, return the text
  toString: function() { return ''; },
  valueOf: function() { return ''; }
};

const colors = ['red', 'green', 'yellow', 'blue', 'magenta', 'cyan', 'white', 'gray'];
const modifiers = ['bold', 'italic', 'underline', 'dim'];

// Add all colors and modifiers directly to chalk
for (const color of colors) {
  chalk[color] = chalk;
}
for (const mod of modifiers) {
  chalk[mod] = chalk;
}

// For chained calls like chalk.bold.red, add them too
for (const mod of modifiers) {
  for (const color of colors) {
    chalk[`${mod}.${color}`] = chalk;
  }
}

// hex, rgb, bgHex, bgRgb
chalk.hex = () => chalk;
chalk.rgb = () => () => chalk;
chalk.bgHex = () => chalk;
chalk.bgRgb = () => () => chalk;

export default chalk;