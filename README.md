# Every Door

**A family describes a missing person once. Every hospital and shelter checks its own private list.**

Live demo: https://every-door-family.vercel.app (no AI key needed for the examples)

Two minute video: https://youtu.be/n9q09zikFLc

After a disaster, families go from hospital to hospital asking the same question. One public list isn't the answer: a list that helps a sister find her brother also helps a stalker find his victim.

Everyone in this demo is made up. **Don't use it with real people yet** (see [What's missing](#whats-missing)).

## How it works

1. The family writes to the assistant in their own words, in any language. It fills in one card in English. Their own name and phone go in the card by hand, so the AI never sees them.
2. The page shows exactly what will be sent and to which desks. Nothing leaves until they say yes.
3. Each desk is its own website with its own agent and its own list. Plain code on the desk's server, not AI, looks for likely matches across spellings and scripts.
4. Staff check the match and ask the person. Only a yes sends an answer back. People who can't answer for themselves are never released, staff can only ask the family to contact them.

The family sees the same "they have your card" for no match, a possible match, and a person who said no.

## Tests

| What | Result |
| --- | --- |
| 200 made-up searches in English letters, with typos, wrong ages or only a first name. Most names on the list are in Nepali script | looking for the exact same letters found 8 people, Every Door showed staff the right person 199 times, with about 1 wrong person per search |
| 200 searches for people who aren't on the list | staff still saw a possible match 44% of the time, which is why a person always checks |
| Someone who knows everything about a listed person | gets the same reply as anyone else, for every person on all four lists |
| 50 cards sent at once by one visitor | 5 accepted, the rest refused |

We wrote both the people and the misspellings, so real life will be harder. Run them with `npm test` and `node test/search-test.mjs`.

## Run it

```shell
git clone https://github.com/cognizant-ai-labs/agentic-web cognizant-ai-labs/agentic-web   # next to this folder
cd every-door && npm install
node server.mjs   # the family site on 127.0.0.1:8080, the desks on localhost:8081 and up
```

## Turn a spreadsheet into a desk

```shell
node kit/make-desk.mjs kit/example.csv --name "Lakeside Shelter" --place "Lake Road" --phone "+00 555 0105"
```

See [kit/README.md](kit/README.md).

## What's missing

- Staff have no login. Anyone with a staff link can answer, which is fine for a demo and not for a hospital.
- The four demo desks run on one hosting account and share one database, with separate keys for each desk. Real desks would run their own.
- Name matching is strong for Hindi and Nepali and weaker for Thai, Arabic and Burmese.
- Real hospitals would have to join, and their privacy rules would have to be checked first.

## Licence

MIT, see [LICENSE](LICENSE). The `runtime/` folder is Apache 2.0, see [runtime/LICENSE.txt](runtime/LICENSE.txt).

## Credits

Built for Cognizant's Open Agentic Web Challenge with the [agentic-web](https://github.com/cognizant-ai-labs/agentic-web) runtime (see `runtime/LICENSE.txt`). Written with the help of AI coding tools.
