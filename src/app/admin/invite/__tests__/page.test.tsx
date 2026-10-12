import { render, screen, within } from '@testing-library/react';
import AdminInvitePage from '@/app/admin/invite/page';
import { useAuth } from '@/context/AuthContext';

jest.mock('@/context/AuthContext', () => ({ useAuth: jest.fn() }));

const mockedUseAuth = useAuth as jest.MockedFunction<typeof useAuth>;

function roleOptionLabels() {
  const select = screen.getByRole('combobox', { name: /role/i });
  return within(select)
    .getAllByRole('option')
    .map((option) => option.textContent);
}

describe('AdminInvitePage role options', () => {
  it('offers every role, including Admin, to an admin', () => {
    mockedUseAuth.mockReturnValue({ role: 'admin' } as ReturnType<typeof useAuth>);
    render(<AdminInvitePage />);

    expect(roleOptionLabels()).toEqual(['Player', 'Committee', 'Admin']);
  });

  it('never offers Admin to a committee member', () => {
    mockedUseAuth.mockReturnValue({ role: 'committee' } as ReturnType<typeof useAuth>);
    render(<AdminInvitePage />);

    expect(roleOptionLabels()).toEqual(['Player', 'Committee']);
  });
});
