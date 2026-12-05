// インフラの設定値。変更するときはdocs/infrastructure/architecture.mdも合わせて更新する。

export const config = {
  stackName: 'ShiftManagementStack',
  region: 'ap-southeast-2',
  availabilityZone: 'ap-southeast-2a',

  instance: {
    name: 'shift-management-server',
    // 変更するとインスタンスが作り直され、中のDBが消える。変更前に必ずバックアップを取る
    blueprintId: 'ubuntu_24_04',
    bundleId: 'micro_3_2',
    // SSHキーペア名。undefinedならリージョンのデフォルトキーペアを使う。
    // 変更するとインスタンスが作り直されるため、コマンド引数ではなくここで固定する
    keyPairName: undefined as string | undefined,
  },

  staticIpName: 'shift-management-ip',

  backupBucket: {
    // Lightsailバケット名は他のユーザーと重複できないため、アカウントIDを付けて作る
    namePrefix: 'shift-management-backup',
    bundleId: 'small_1_0',
  },

  // インスタンスの異常をメールで知らせるアラーム。Lightsailは5分ごとに値を集計する。
  // periods: この回数だけ連続でしきい値以上になったら通知する
  alarms: [
    {
      id: 'StatusCheckAlarm',
      name: 'shift-management-status-check',
      // インスタンスやAWS側の機器に異常があると1になる
      metricName: 'StatusCheckFailed',
      threshold: 1,
      periods: 2,
    },
    {
      id: 'CpuAlarm',
      name: 'shift-management-cpu',
      // CPU使用率（%）。高い状態が続くと処理が遅くなる
      metricName: 'CPUUtilization',
      threshold: 80,
      periods: 3,
    },
  ],
};

// 環境ごとに変わる値は、コマンド実行時に指定する
//   npx cdk synth -c adminCidr=203.0.113.10/32
//   複数のときはカンマ区切り: -c adminCidr=203.0.113.10/32,198.51.100.20/32
// ここにはインスタンスの置き換えを起こさない値だけを置く
export interface RuntimeSettings {
  adminCidrs: string[];
}

const IPV4_CIDR = /^(\d{1,3}\.){3}\d{1,3}\/\d{1,2}$/;

export function readRuntimeSettings(
  getContext: (key: string) => unknown,
): RuntimeSettings {
  const adminCidr = optionalString(getContext('adminCidr') ?? process.env.ADMIN_CIDR);
  const adminCidrs = adminCidr ? adminCidr.split(',').map((cidr) => cidr.trim()) : [];

  for (const cidr of adminCidrs) {
    if (!IPV4_CIDR.test(cidr)) {
      throw new Error(`adminCidrはIPv4のCIDR形式で指定する（例: 203.0.113.10/32）: ${cidr}`);
    }
  }

  return { adminCidrs };
}

function optionalString(value: unknown): string | undefined {
  if (typeof value !== 'string' || value.trim() === '') {
    return undefined;
  }
  return value.trim();
}
