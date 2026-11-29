# Listing Check
An HTML, CSS and JavaScript internship research platform for P24, “Is This Internship Real?”, by Suraj Shrivastav, Vanshika Verma and Nisha. Built for a first-year B.Tech CSE design thinking project at Lovely Professional University.

## Run locally
Install Node.js 22 or later, extract the project and run:
```sh
npm start
```
Open http://localhost:3000. No packages, database or credentials are required for the basic checker. Run `npm test` for the evidence and API tests. The HTML needs its JavaScript API, so use the local server or Vercel.

## Use it
Enter a company name, a listing URL, or a recruiter email. Add the role title, college and public placement notice when available. A report includes the evidence for each claim and links to inspect. Print the report from the result. There are no user accounts or saved submissions. The browser removes email local parts and URL queries/fragments before making the request. The app does not send mail, log in to campus portals or process uploaded documents.

## Evidence sources
- First-party careers references for Infosys, TCS, Microsoft, Google and Amazon are listed in `lib/reference.js`. These are independent starting points, not a database of approved internships.
- For other names, a live Wikidata search surfaces candidates and their P856 website statements. Ambiguous matches remain unresolved. A registry website or matching email domain cannot authenticate the sender.
- Direct Greenhouse and Lever listing URLs use public job APIs. A board record can establish publication there. Its connection to the employer must be checked separately.
- Selected first-party careers pages can expose a structured JobPosting. The stronger corroboration outcome requires an internship title, an unexpired stated deadline and a matching submitted title and hiring organisation when supplied.
- Public Google News coverage and targeted links to Google Search work without a paid search key. To show full web results inside the report, optionally set a server-only `SERPER_API_KEY` in Vercel Environment Variables and redeploy. Serper usage follows the account’s quota; set a provider spending cap before enabling it for a public deployment.
- LPU’s public pages and UMS reference are included. Other colleges are looked up in the ROR directory. For a private notice, check LPU Touch or the placement portal separately. Only public LPU pages on reviewed hosts are read automatically. A company or role mention alone does not establish that applications are open.
- Third-party vacancies, unsupported sites, empty records, deadlines, network failures and conflicting evidence are surfaced without inventing a legitimacy score. Automated checking uses fixed providers and approved first-party hosts; user-supplied arbitrary URLs are never fetched on the server. Redirects are not followed.

## GitHub and Vercel
Create a new repository, add the extracted project contents at its root and push the main branch. In Vercel choose **Add New → Project**, import the repository, and deploy. Use the Other preset and the repo root, with no install/build command. The tracked configuration serves `public/` and the JavaScript function in `api/check.js`. Keep credentials out of source control. Set the optional search key only in server-side settings.

See the [deployment and verification guide](docs/DEPLOYMENT.md) for project settings and a check of the live API.

## P24 course documents

The PDFs trace the design from a forwarded internship message to a prototype that helps students decide what to check next. They use public sources and label simulated interviews, surveys and usability sessions. The application tests run separately with `npm test`.

| Checkpoint | Document |
| --- | --- |
| CP1 | [Project registration and approval draft](docs/checkpoints/P24_CP1_Project_Approval.pdf) |
| CP2 | [Empathy research and fieldwork plan](docs/checkpoints/P24_CP2_Empathy_Research.pdf) |
| CP3 | [Problem definition](docs/checkpoints/P24_CP3_Problem_Definition.pdf) |
| CP4 | [Ideas and selection](docs/checkpoints/P24_CP4_Ideas_and_Selection.pdf) |
| CP5 | [Prototype and test plan](docs/checkpoints/P24_CP5_Prototype_and_Test_Plan.pdf) |
| CP6 | [Testing and iteration](docs/checkpoints/P24_CP6_Testing_and_Iteration.pdf) |
| CP7 | [Final report draft](docs/checkpoints/P24_CP7_Final_Report_Draft.pdf) · [Showcase slides](docs/checkpoints/P24_CP7_Showcase_Slides.pdf) |

### Integration references
- [Vercel Node.js Functions](https://vercel.com/docs/functions/runtimes/node-js)
- [Wikibase API](https://www.mediawiki.org/wiki/Wikibase/API), [ROR API](https://ror.readme.io/docs/rest-api)
- [Greenhouse public job board](https://docs.greenhouse.io/job-board.html), [Lever postings API](https://github.com/lever/postings-api)
- [LPU UMS](https://ums.lpu.in/), [Google News](https://news.google.com/), [Serper](https://serper.dev/)
