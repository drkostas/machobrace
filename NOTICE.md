# Where this code comes from

The folder `src/liftosaur` contains parts of [Liftosaur](https://github.com/astashov/liftosaur) by Anton Astashov and its contributors, taken from commit `dc22be301574775e15634867f7e61c6231a6121b` of 22 December 2026. Liftosaur has the GNU Affero General Public License, version 3, and so does this repository. The full text is in `LICENSE`.

The first commit of this repository holds these parts exactly as `scripts/extract-liftosaur.mjs` took them. The list of functions it starts from is in `scripts/liftosaur-entry.txt`. The script keeps only the functions, types and lists that the planner needs, word for word. Every later change to them is in the history of this repository.

The programs in `src/programs.json` are the texts of the built-in programs of Liftosaur. Each one names its author and the page it comes from.

## micro-memoize

The built files contain [micro-memoize](https://github.com/planttheidea/micro-memoize), with this licence.

MIT License

Copyright (c) 2018 Tony Quetano

Permission is hereby granted, free of charge, to any person obtaining a copy
of this software and associated documentation files (the "Software"), to deal
in the Software without restriction, including without limitation the rights
to use, copy, modify, merge, publish, distribute, sublicense, and/or sell
copies of the Software, and to permit persons to whom the Software is
furnished to do so, subject to the following conditions:

The above copyright notice and this permission notice shall be included in all
copies or substantial portions of the Software.

THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR
IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY,
FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE
AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER
LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM,
OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE
SOFTWARE.
