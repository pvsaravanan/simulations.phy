// Vite 8 needs Node >= 20.19 or >= 22.12. Fail with a clear message instead of a cryptic ESM error.
const [maj, min] = process.versions.node.split('.').map(Number)
const ok = maj > 22 || (maj === 22 && min >= 12) || (maj === 20 && min >= 19)
if (!ok) {
  console.error(`\nNode ${process.versions.node} is too old for this project (Vite 8 needs 20.19+ or 22.12+).`)
  console.error('Run:  nvm use        (reads .nvmrc; `nvm install` first if needed)')
  console.error('Or make it permanent:  nvm alias default 22\n')
  process.exit(1)
}
