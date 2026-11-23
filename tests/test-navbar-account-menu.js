const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = process.cwd();
const navbar = fs.readFileSync(path.join(root, 'components', 'NavbarClient.tsx'), 'utf8');
const styles = fs.readFileSync(path.join(root, 'app', 'globals.css'), 'utf8');

assert(navbar.includes('aria-expanded={profileOpen}'), 'The user-menu trigger should expose its expanded state.');
assert(navbar.includes('portal-account-menu-transition'), 'The account menu should remain mounted for bidirectional transitions.');
assert(navbar.includes('portal-account-menu-visible') && navbar.includes('portal-account-menu-hidden'), 'The account menu should transition between visible and hidden states.');
assert(styles.includes('isolation: isolate;'), 'The navbar should isolate its composited paint surface.');
assert(styles.includes('.portal-dropdown {') && styles.includes('  isolation: isolate;'), 'The dropdown should isolate its own backdrop-filter paint surface.');
assert(styles.includes('visibility: hidden;') && styles.includes('transition: opacity 180ms ease, transform 180ms cubic-bezier'), 'The account menu should close with a smooth opacity/transform transition.');
assert(styles.includes('border-top-color: rgba(247, 217, 150, 0.28);'), 'The account menu should visually connect to the gold-edged top bar.');

console.log('Navbar account-menu transition and paint-isolation guardrails are present.');
