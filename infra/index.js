// Hosting na Cloudflare: projekt v Pages, dvě domény a jejich DNS záznamy. Nic jiného v zóně mtesar.com tenhle program nezná a nemění.
// Web sem nenahrává, to dělá GitHub Actions. Spouští se přes ./infra.sh, který doplní token a ID účtu a zóny.
import pulumi from '@pulumi/pulumi';
import cloudflare from '@pulumi/cloudflare';

const need = (name) => {
  if (!process.env[name]) throw Error(`chybí ${name}, spusť program přes ./infra.sh`);
  return process.env[name];
};
const accountId = need('CLOUDFLARE_ACCOUNT_ID');
const zoneId = need('CLOUDFLARE_ZONE_ID');

// Větve jsou jen označení nahraných verzí v Pages, v gitu neexistují. Nahrání pod PRODUCTION jde na ostrý web.
const PRODUCTION = 'production';
const STAGING = 'staging';

const project = new cloudflare.PagesProject(
  'web',
  { accountId, name: 'utes', productionBranch: PRODUCTION },
  { protect: true }, // smazání projektu by shodilo web
);

function address(id, name, target) {
  // Doména musí být nejdřív v projektu, jinak záznam vede do prázdna (chyba 522). Při rušení jde naopak první záznam,
  // aby nikdy neukazoval na projekt, který už neexistuje a mohl by si ho založit někdo cizí.
  const domain = new cloudflare.PagesDomain(id, { accountId, projectName: project.name, name });
  new cloudflare.DnsRecord(
    id,
    {
      zoneId,
      name,
      type: 'CNAME',
      content: target,
      proxied: true, // bez proxy by staging ukazoval produkci
      ttl: 1, // automaticky, jiné s proxy nejde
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
