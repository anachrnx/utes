# Hosting of Útes

Cloudflare serves the site and answers DNS for `mtesar.com`. This folder describes the hosting as code, in [Pulumi](https://www.pulumi.com/docs/iac/):

- the Cloudflare Pages project `utes`,
- its domains `utes.mtesar.com` (production) and `utes-staging.mtesar.com` (staging),
- a DNS record for each of them.

It does **not** upload the site; GitHub Actions do that. It also does not know about anything else in the `mtesar.com` zone, so mail and other subdomains are safe from it.

## How it fits together

| What | Who does it | With which token |
|---|---|---|
| project, domains, DNS | the owner, by hand, with `./infra.sh` | `utes-infra`, in the macOS Keychain |
| uploading the site | GitHub Actions | `utes-github-actions`, in GitHub Secrets |

`production` and `staging` are labels of uploads inside Pages, not git branches. An upload labelled `production` goes live; any other label gets its own address, `<label>.<project>.pages.dev`.

## Tokens

The links open Cloudflare with the form filled in. Cloudflare silently leaves out anything it does not recognise, so compare the form with the table before creating the token.

**1. [Create `utes-infra`](https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22page%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22dns%22%2C%22type%22%3A%22edit%22%7D%2C%7B%22key%22%3A%22zone%22%2C%22type%22%3A%22read%22%7D%5D&accountId=%2A&zoneId=all&name=utes-infra)**

| Field | Value |
|---|---|
| Permissions | Account · Cloudflare Pages · Edit |
| | Zone · DNS · Edit |
| | Zone · Zone · Read |
| Account resources | only the account that holds `mtesar.com` |
| Zone resources | Specific zone · `mtesar.com` |
| Expiration | 30 days |

**2. [Create `utes-github-actions`](https://dash.cloudflare.com/profile/api-tokens?permissionGroupKeys=%5B%7B%22key%22%3A%22page%22%2C%22type%22%3A%22edit%22%7D%5D&accountId=%2A&zoneId=all&name=utes-github-actions)**

| Field | Value |
|---|---|
| Permissions | Account · Cloudflare Pages · Edit, nothing else |
| Account resources | only the account that holds `mtesar.com` |
| Expiration | 1 year |

Cloudflare shows a token only once. Store it straight away:

```bash
./infra.sh token                         # asks for utes-infra and puts it in the Keychain
./infra.sh check                         # does it work and see mtesar.com?
gh secret set CLOUDFLARE_API_TOKEN       # asks for utes-github-actions
gh secret set CLOUDFLARE_ACCOUNT_ID      # asks for the account ID
```

The account ID is in the address of the Cloudflare dashboard, `dash.cloudflare.com/<account ID>/…`. It is not a password, but it has no business in a public repository either.

## Changing the hosting

You need Node and Pulumi (`brew install pulumi`). Edit `index.js`, then:

```bash
./infra.sh preview --diff     # what would change; read it
./infra.sh up                 # shows it again and asks before doing it
```

Stop if the preview wants to **delete** or **replace** something you did not touch. The project is protected, so Pulumi refuses to delete it.

If someone changes the hosting in the dashboard, `./infra.sh refresh` brings that into the state, and the next preview shows how it differs from the code.

### First run

1. Create and store both tokens.
2. `./infra.sh preview --diff` must show only creations: the project, two domains and two DNS records (and the stack itself).
3. `./infra.sh up`.
4. Upload the first version of production and staging. Until then both addresses return an error.
5. Go through the [checks](#checks).

### Lost state

Pulumi remembers what it created in `~/.local/share/utes-infra`, outside the repository, encrypted with a passphrase from the Keychain (`utes-infra`, account `passphrase`). Back up both. If they are lost the site keeps running. Move the old folder away and import the five resources into a new state with [`./infra.sh import`](https://www.pulumi.com/docs/iac/cli/commands/pulumi_import/), then check that the preview shows no changes. Do not run `up` before that; it would try to create everything again.

## Moving a domain from another host to Cloudflare

For `mtesar.com` **this is done**: it is registered at Namecheap and its nameservers are `arnold.ns.cloudflare.com` and `lily.ns.cloudflare.com`. There is nothing to set at Namecheap, and records entered there would have no effect. The steps below are for another domain, or for doing it again.

There are three separate things, and only the second one has to move:

- **Registrar** – where the domain is paid for. It can stay where it is.
- **DNS** – who answers where the domain leads. The registrar's *nameserver* setting decides this.
- **Hosting** – the server that sends the page. A DNS record points to it.

1. **Write down the existing records** at the old DNS provider: all A, AAAA, CNAME, MX, TXT, SRV and CAA, including subdomains. An export of the zone file is best. Mail depends on MX and TXT (SPF, DKIM, DMARC). DKIM is often a CNAME such as `sig1._domainkey`.
2. In Cloudflare, choose **Onboard a domain** and the Free plan. Cloudflare looks for records by itself, but it **does not find all of them**. Compare its list with yours and add what is missing.
3. Set mail records and anything that is not a website to **DNS only** (grey cloud).
4. **Turn DNSSEC off** at the registrar if it is on, and wait until the DS record is gone (`dig +short DS example.com` prints nothing). Changing nameservers with DNSSEC on can make the domain unreachable.
5. Replace the nameservers at the registrar with the two that Cloudflare gave you. At Namecheap: *Domain List → Manage → Nameservers → Custom DNS*, then the green tick.
6. Wait for Cloudflare to report the domain as active. It can take up to 24 hours. Leave the old DNS and hosting running until then.
7. Check web and mail, then turn DNSSEC on again, this time in Cloudflare.

### What a CNAME does here

| Name | Type | Target | Proxy |
|---|---|---|---|
| `utes` | CNAME | `<project>.pages.dev` | on |
| `utes-staging` | CNAME | `staging.<project>.pages.dev` | on |

- Pulumi creates these; do not add them by hand.
- A CNAME alone is not enough. The Pages project must know the domain too, otherwise visitors get error 522.
- With the proxy off, staging would show production.
- Staging is `utes-staging`, not `staging.utes`, because the free certificate covers only one level of subdomains.
- When cancelling the hosting, delete the DNS record **first** and the project after it. A record left pointing to a deleted `pages.dev` name can let a stranger take that name and serve their own page on your domain.

## Security

This repository is public and so are its Actions logs.

- No token, account ID, zone ID or Pulumi state is in the repository. `.gitignore` covers the files where they could appear, and GitHub's push protection is a second net, not the first.
- `infra.sh` reads the token from the Keychain and does not put it in files, shell history or command arguments. Programs running under the same user can still read that Keychain entry, which is why the token expires.
- The token in GitHub cannot touch DNS or mail. Cloudflare does not limit Pages tokens to one project, so it **could** change every Pages project in the account.
- Pull requests from forks do not get the token. Anyone with write access to the repository can reach it, so give that access only to people you would trust with the live site.
- Pages previews and staging are public to anyone who knows the address. Do not upload anything private.
- Cloudflare can add its Web Analytics script to pages by itself. `TERMS.cs.md` promises that nobody is tracked, so it must stay off: *Web Analytics → Manage site → Disable*.

**When a token leaks**, or you only suspect it: [roll or delete it](https://dash.cloudflare.com/profile/api-tokens) in Cloudflare first, because removing it from git does not help. Then store the new one, look through the account's audit log and the list of deployments, and redeploy if anything is not yours.

### Error 1050 on every address

Cloudflare can block every hostname in the account that has no Access application: *Zero Trust → Access controls → Access settings → Block traffic to all domains in this account*. While it is on, the site answers 403 with `error code: 1050` and its certificates may not be issued. Exempting `mtesar.com` was not enough, because the site also runs on `pages.dev`, so the setting has to be **off**.

With it off, every proxied hostname, Worker and Pages project in the account is public unless it has an Access application of its own. Give anything private its own application before deploying it.

## Checks

```bash
dig +short NS mtesar.com                           # two Cloudflare nameservers
dig +short MX mtesar.com                           # mail unchanged
curl -sI https://utes.mtesar.com/                  # 200
curl -sI https://utes.mtesar.com/assets/nope.bin   # 404, not 200
curl -sI https://utes-staging.mtesar.com/ | grep -i x-robots-tag   # noindex
curl -s https://utes.mtesar.com/ | grep -c cloudflareinsights      # 0, no tracking script
```

## Going back to an older version

In Cloudflare: *Workers & Pages → utes → Deployments*, choose an older production deployment and *Rollback*. The next release replaces it. Follow up with a fix in `main`; a rollback changes nothing in git.
