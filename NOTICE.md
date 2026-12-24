# Where this code comes from

The folder `src/liftosaur` contains parts of [Liftosaur](https://github.com/astashov/liftosaur) by Anton Astashov and its contributors, taken from commit `dc22be301574775e15634867f7e61c6231a6121b` of 22 December 2026. Liftosaur has the GNU Affero General Public License, version 3, and so does this repository. The full text is in `LICENSE`.

The first commit of this repository holds these parts exactly as `scripts/extract-liftosaur.mjs` took them. The list of functions it starts from is in `scripts/liftosaur-entry.txt`. The script keeps only the functions, types and lists that the planner needs, word for word. Every later change to them is in the history of this repository.

The programs in `src/programs.json` are the texts of the built-in programs of Liftosaur. Each one names its author and the page it comes from.
