# Make a desk from a spreadsheet

Save the shelter's list as CSV, then:

```shell
node kit/make-desk.mjs list.csv --name "Lakeside Shelter" --place "Lake Road" --phone "+00 555 0105"
node server.mjs
```

It writes `desks/lakeside-shelter.mjs`. That gives you a public page with its own agent, a staff page, and a private list that is never copied into the published files. Delete the demo desks you don't want.

| We need | Column names it knows |
| --- | --- |
| Name, in any script | name, full name, patient, full_name, or given_name with family_name |
| Age | age, approx age, about age (a range like 30-40 becomes 35) |
| Sex | sex, gender |
| Clothes, scars, things carried | marks, details, description, clothes, clothing, other, notes |
| Where they were found | found, found at, where found, location, last_known_location |
| Can they agree for themselves? | can answer, can agree, able to answer, conscious |

Names like `given_name` and `last_known_location` are from PFIF, the format Google's Person Finder uses, so a CSV with those columns works as it is.

Anything unclear in the last column counts as **no**. The tool tells you which columns it left out and which rows need a look.

**The file has private details in it.** Git ignores every desk except the demo ones. Don't share it, and don't use this with real people until the staff page has a login.
