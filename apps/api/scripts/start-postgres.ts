/**
 * 本地嵌入式 PostgreSQL（无 Docker 环境时的开发备选）。
 * 数据/角色与 .env.example 保持一致：dapp / dapp_dev_pwd / dapp_starter。
 */
async function main() {
  // @ts-expect-error embedded-postgres 的 exports 映射需要 nodenext 解析，运行时可用
  const mod: any = await import('embedded-postgres');
  const EmbeddedPostgres = mod.EmbeddedPostgres || mod.default;

  const pg = new EmbeddedPostgres({
    databaseDir: './.pgdata-dapp',
    user: 'dapp',
    password: 'dapp_dev_pwd',
    port: 5434,
    postgresFlags: ['-h', '127.0.0.1', '-c', 'listen_addresses=127.0.0.1'],
  });

  await pg.initialise();
  await pg.start();

  console.log('Postgres started on 127.0.0.1:5434 (user: dapp, initial db: dapp)');
  console.log('Press Ctrl+C to stop');

  process.on('SIGINT', async () => {
    await pg.stop();
    process.exit(0);
  });
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
