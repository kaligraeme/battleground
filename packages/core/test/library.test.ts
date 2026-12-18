import { describe, expect, it } from 'vitest';
import { BUILTIN_BLUEPRINTS, BUILTIN_TEMPLATES, OT_ROLES, evaluatePacket, DEFAULT_RANGE_CONFIG, buildChains, deriveRange, templateInfo, validateConfigText } from '../src';

const builtTemplates = new Set(BUILTIN_TEMPLATES.map((t) => t.name));

describe('built-in blueprints', () => {
  it.each(BUILTIN_BLUEPRINTS.map((b) => [b.id, b] as const))('%s is a valid, deployable config', (_id, blueprint) => {
    const result = validateConfigText(blueprint.config, { rangeId: 'BG', userId: 'BG', builtTemplates, ansible: OT_ROLES.map((r) => ({ name: r.name, type: 'role' as const })), nodes: ['battleground'] });
    expect(result.ludusError).toBeUndefined();
    expect(result.issues.filter((i) => i.severity !== 'info')).toEqual([]);
    const chains = buildChains(result.config!, { rangeNumber: 1, hostLocalIp: '203.0.113.136', hostPublicIp: '203.0.113.136', grants: [], testing: { enabled: false, allowed: [] } });
    expect(chains.problems).toEqual([]);
  });
});

describe('deriveRange', () => {
  it('resolves the default range', () => {
    const { config } = validateConfigText(DEFAULT_RANGE_CONFIG, { rangeId: 'JD' });
    const range = deriveRange(config, { rangeId: 'JD', rangeNumber: 2 });
    expect(range.cidr).toBe('10.2.0.0/16');
    expect(range.router).toMatchObject({ name: 'JD-router-debian13-x64', hostname: 'JD-router', template: 'debian-13-x64-server-template', cpus: 2, ramGb: 2, ramMinGb: 0.5, wanIp: '192.0.2.102' });
    expect(range.vlans.map((v) => [v.vlan, v.cidr, v.gateway, v.vms.map((vm) => vm.ip)])).toEqual([
      [10, '10.2.10.0/24', '10.2.10.254', ['10.2.10.11', '10.2.10.21']],
      [99, '10.2.99.0/24', '10.2.99.254', ['10.2.99.1']],
    ]);
    expect(range.vms.map((vm) => [vm.name, vm.hostname, vm.os])).toEqual([
      ['JD-ad-dc-win2022-server-x64', 'JD-DC01-2022', 'windows'],
      ['JD-ad-win11-22h2-enterprise-x64-1', 'JD-WIN11-22H2-1', 'windows'],
      ['JD-kali', 'JD-kali', 'linux'],
    ]);
    expect(range.vms[2]?.testing).toEqual({ snapshot: false, blockInternet: false });
    expect(range.vms[0]?.testing).toEqual({ snapshot: true, blockInternet: true });
    expect(range.policy).toMatchObject({ interVlan: 'REJECT', external: 'ACCEPT', wireguard: 'REJECT' });
    expect(range.totals).toEqual({ vms: 3, cpus: 12, ramGb: 24 });
  });

  it('keeps going on a draft with unplaceable entries', () => {
    const range = deriveRange({ ludus: [{ vm_name: 'x' } as never, { vm_name: 'ok', hostname: 'ok', template: 't', vlan: 10, ip_last_octet: 5, ram_gb: 1, cpus: 1, linux: true }] }, { rangeId: 'A', rangeNumber: 1 });
    expect(range.unplaced).toEqual([0]);
    expect(range.vms.map((vm) => vm.index)).toEqual([1]);
  });
});

describe('template catalog', () => {
  it('knows the built-in templates and guesses the rest', () => {
    expect(BUILTIN_TEMPLATES.map((t) => t.name).sort()).toEqual([
      'debian-12-x64-server-template',
      'debian-13-x64-server-template',
      'kali-x64-desktop-template',
      'win11-22h2-x64-enterprise-template',
      'win2022-server-x64-template',
    ]);
    expect(templateInfo('my-win7-template').os).toBe('windows');
    expect(templateInfo('custom-macos-14-template').os).toBe('macos');
    expect(templateInfo('alpine-template').os).toBe('linux');
  });
});

describe('the OT/ICS blueprint', () => {
  const blueprint = BUILTIN_BLUEPRINTS.find((b) => b.id === 'ics-purdue')!;
  const { config } = validateConfigText(blueprint.config, { rangeId: 'BG' });
  const env = { rangeNumber: 1, hostLocalIp: '203.0.113.136', hostPublicIp: '203.0.113.136', grants: [], testing: { enabled: false, allowed: [] } };
  const chains = buildChains(config!, env);
  const verdict = (src: string, dst: string, port: number) => evaluatePacket({ src, dst, protocol: 'tcp', port }, chains, env).verdict;

  it('needs the ot_* roles, which a fresh Ludus server does not have', () => {
    const result = validateConfigText(blueprint.config, { rangeId: 'BG', userId: 'BG', ansible: [] });
    expect(result.ludusError).toBe("the role 'ot_scadalts' does not exist on the Ludus server for user BG");
  });

  it('lets each Purdue level reach only the one below, over named protocols', () => {
    expect(verdict('10.1.40.10', '10.1.50.10', 502)).toBe('ACCEPT'); // HMI -> PLC, Modbus
    expect(verdict('10.1.40.10', '10.1.50.10', 102)).toBe('REJECT'); // HMI -> PLC, S7: not allowed
    expect(verdict('10.1.30.20', '10.1.50.11', 102)).toBe('ACCEPT'); // engineering workstation -> S7 PLC
    expect(verdict('10.1.50.10', '10.1.60.10', 502)).toBe('ACCEPT'); // PLC -> process I/O
    expect(verdict('10.1.20.10', '10.1.30.20', 3389)).toBe('ACCEPT'); // jump host -> EWS
    expect(verdict('10.1.10.21', '10.1.50.10', 502)).toBe('REJECT'); // enterprise -> PLC directly
    expect(verdict('10.1.99.1', '10.1.50.10', 502)).toBe('REJECT'); // attacker -> PLC directly
  });

  it('keeps OT off the internet while the enterprise keeps it', () => {
    expect(verdict('10.1.10.21', '93.184.215.14', 443)).toBe('ACCEPT');
    expect(verdict('10.1.50.10', '93.184.215.14', 443)).not.toBe('ACCEPT');
    expect(verdict('10.1.30.10', '93.184.215.14', 443)).not.toBe('ACCEPT');
  });
});

describe('the ICS reference architectures', () => {
  const env = { rangeNumber: 1, hostLocalIp: '203.0.113.136', hostPublicIp: '203.0.113.136', grants: [], testing: { enabled: false, allowed: [] } };
  const firewall = (id: string) => {
    const { config } = validateConfigText(BUILTIN_BLUEPRINTS.find((b) => b.id === id)!.config, { rangeId: 'BG' });
    const chains = buildChains(config!, env);
    return (src: string, dst: string, port: number, protocol = 'tcp') => evaluatePacket({ src, dst, protocol, port }, chains, env).verdict;
  };
  const INTERNET = '93.184.215.14';

  it('ICS starter: the attacker is already on the control network; only the PLC drives the process', () => {
    const v = firewall('ics-starter');
    expect(v('10.1.99.1', '10.1.10.20', 502)).toBe('ACCEPT'); // attacker -> PLC
    expect(v('10.1.10.20', '10.1.20.10', 502)).toBe('ACCEPT'); // PLC -> process I/O
    expect(v('10.1.10.10', '10.1.20.10', 502)).toBe('REJECT'); // HMI -> process I/O directly
    expect(v('10.1.20.10', INTERNET, 443)).not.toBe('ACCEPT');
  });

  it('water treatment: data flows out to the DMZ, control stays in the control centre', () => {
    const v = firewall('ics-water');
    expect(v('10.1.10.50', '10.1.20.10', 3000)).toBe('ACCEPT'); // business -> historian dashboards
    expect(v('10.1.10.50', '10.1.40.10', 502)).toBe('REJECT'); // business -> PLC
    expect(v('10.1.30.10', '10.1.20.10', 8086)).toBe('ACCEPT'); // SCADA -> DMZ historian
    expect(v('10.1.20.10', '10.1.30.10', 8086)).toBe('REJECT'); // DMZ -> SCADA
    expect(v('10.1.20.20', '10.1.30.20', 3389)).toBe('ACCEPT'); // jump host -> EWS
    expect(v('10.1.30.10', '10.1.50.10', 20000)).toBe('ACCEPT'); // SCADA -> pump station RTU
    expect(v('10.1.30.11', '10.1.50.10', 20000)).toBe('REJECT'); // HMI -> RTU
    expect(v('10.1.40.10', INTERNET, 443)).not.toBe('ACCEPT');
  });

  it('substation: only SCADA polls the gateways, only the EWS touches the relays', () => {
    const v = firewall('ics-substation');
    expect(v('10.1.10.50', '10.1.20.11', 3000)).toBe('ACCEPT'); // corporate -> historian dashboards
    expect(v('10.1.10.50', '10.1.20.10', 8080)).toBe('REJECT'); // corporate -> SCADA
    expect(v('10.1.20.10', '10.1.30.10', 20000)).toBe('ACCEPT'); // SCADA -> substation A gateway
    expect(v('10.1.20.10', '10.1.30.21', 502)).toBe('REJECT'); // SCADA -> relay
    expect(v('10.1.20.20', '10.1.40.21', 502)).toBe('ACCEPT'); // EWS -> substation B relay
    expect(v('10.1.20.11', '10.1.40.21', 502)).toBe('REJECT'); // historian -> relay
  });

  it('building automation: the vendor rule lets guest Wi-Fi reach the BMS, but not the controllers', () => {
    const v = firewall('ics-building');
    expect(v('10.1.30.50', '10.1.20.10', 8080)).toBe('ACCEPT'); // guest Wi-Fi -> BMS (the weakness)
    expect(v('10.1.30.50', '10.1.20.21', 47808, 'udp')).toBe('REJECT'); // guest Wi-Fi -> BACnet controller
    expect(v('10.1.10.21', '10.1.20.10', 8080)).toBe('ACCEPT'); // facilities -> BMS
    expect(v('10.1.30.50', '10.1.10.21', 445)).toBe('REJECT'); // guest Wi-Fi -> corporate
  });
});
