import { fetchPlayerContacts, withContacts } from '../repositories/playerContacts';

describe('player contacts', () => {
  it('asks the RPC for the given players', async () => {
    const rpc = jest.fn().mockResolvedValue({ data: [], error: null });
    await fetchPlayerContacts({ rpc } as never, ['a']);
    expect(rpc).toHaveBeenCalledWith('get_player_contacts', { p_player_ids: ['a'] });
  });

  it('merges contacts by player id and blanks the ones not returned', () => {
    const merged = withContacts([{ id: 'a' }, { id: 'b' }], [{ player_id: 'a', email: 'a@x.test', phone: '1' }]);
    expect(merged).toEqual([
      { id: 'a', email: 'a@x.test', phone: '1' },
      { id: 'b', email: '', phone: null },
    ]);
  });
});
