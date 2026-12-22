import { ForbiddenException, UnauthorizedException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { Test, TestingModule } from '@nestjs/testing';
import bcrypt from 'bcrypt';
import { UserType, VendorStatus } from 'generated/prisma/enums';
import { UserService } from 'src/user/user.service';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;

  const mockUserService = {
    getUserForLogin: jest.fn(),
  };

  const mockJwtService = {
    signAsync: jest.fn(),
  };

  const password = '12345678';

  const baseUser = {
    id: 1,
    name: 'Test Admin',
    email: 'superadmin@gmail.com',
    phone: null,
    password: '',
    userType: UserType.ADMIN,
    vendor: null,
    admin: { userId: 1, role: 'SUPER_ADMIN' },
    customer: null,
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    mockJwtService.signAsync.mockResolvedValue('test-token');

    const module: TestingModule = await Test.createTestingModule({
      providers: [
        AuthService,
        { provide: UserService, useValue: mockUserService },
        { provide: JwtService, useValue: mockJwtService },
      ],
    }).compile();

    service = module.get<AuthService>(AuthService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });

  it('rejects login when user is not found', async () => {
    mockUserService.getUserForLogin.mockResolvedValue(null);

    await expect(service.login('nobody@example.com', password)).rejects.toThrow(
      UnauthorizedException,
    );
  });

  it('rejects login with wrong password', async () => {
    mockUserService.getUserForLogin.mockResolvedValue({
      ...baseUser,
      password: await bcrypt.hash(password, 10),
    });

    await expect(
      service.login(baseUser.email, 'wrong-password'),
    ).rejects.toThrow(UnauthorizedException);
  });

  it('logs in admin user and returns access token', async () => {
    mockUserService.getUserForLogin.mockResolvedValue({
      ...baseUser,
      password: await bcrypt.hash(password, 10),
    });

    const result = await service.login(baseUser.email, password);

    expect(result.access_token).toBe('test-token');
    expect(result.user.email).toBe(baseUser.email);
    expect(mockJwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ sub: baseUser.id, email: baseUser.email }),
    );
  });

  it('rejects vendor whose account is not approved', async () => {
    mockUserService.getUserForLogin.mockResolvedValue({
      ...baseUser,
      userType: UserType.VENDOR,
      admin: null,
      vendor: {
        userId: 1,
        businessName: 'Test Shop',
        address: 'Dhaka',
        status: VendorStatus.PENDING,
        isActive: true,
      },
      password: await bcrypt.hash(password, 10),
    });

    await expect(service.login(baseUser.email, password)).rejects.toThrow(
      ForbiddenException,
    );
  });
});
