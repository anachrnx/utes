// Hosting on Cloudflare: a Pages project, two domains and their DNS records. This program knows and changes nothing else in the mtesar.com zone.
// It does not upload the site, GitHub Actions does that. Run it through ./infra.sh, which fills in the token and the account and zone IDs.
import pulumi from '@pulumi/pulumi';
import cloudflare from '@pulumi/cloudflare';

const need = (name) => {
  if (!process.env[name]) throw Error(`${name} is missing, run the program through ./infra.sh`);
  return process.env[name];
};
const accountId = need('CLOUDFLARE_ACCOUNT_ID');
const zoneId = need('CLOUDFLARE_ZONE_ID');

// The branches are only labels of the uploaded versions in Pages, they do not exist in git. An upload under PRODUCTION goes to the live site.
const PRODUCTION = 'production';
const STAGING = 'staging';

const project = new cloudflare.PagesProject(
  'web',
  { accountId, name: 'utes', productionBranch: PRODUCTION },
  { protect: true }, // deleting the project would take the site down
);

function address(id, name, target) {
  // The domain must be in the project first, otherwise the record leads nowhere (error 522). On removal the record goes first,
  // so that it never points to a project that no longer exists and that a stranger could create.
  const domain = new cloudflare.PagesDomain(id, { accountId, projectName: project.name, name });
  new cloudflare.DnsRecord(
    id,
    {
      zoneId,
      name,
      type: 'CNAME',
      content: target,
      proxied: true, // without the proxy staging would show production
      ttl: 1, // automatic, nothing else works with the proxy
      comment: 'Managed by Pulumi, github.com/michtesar/utes/infra',
    },
    { dependsOn: domain },
  );
  return `https://${name}/`;
}

export const pagesDev = project.subdomain;
export const production = address('production', 'utes.mtesar.com', project.subdomain);
export const staging = address(
  'staging',
  'utes-staging.mtesar.com',
  pulumi.interpolate`${STAGING}.${project.subdomain}`,
);
