import { Test, TestingModule } from '@nestjs/testing';
import { CategoryService } from 'src/category/category.service';
import { SupabaseService } from 'src/common/supabase/supabase.service';
import { PrismaService } from 'src/prisma.service';
import { ServicesService } from 'src/services/services.service';
import { UserService } from 'src/user/user.service';
import { VendorService } from './vendor.service';

describe('VendorService', () => {
  let service: VendorService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        VendorService,
        { provide: UserService, useValue: {} },
        { provide: ServicesService, useValue: {} },
        { provide: CategoryService, useValue: {} },
        { provide: PrismaService, useValue: {} },
        { provide: SupabaseService, useValue: {} },
      ],
    }).compile();

    service = module.get<VendorService>(VendorService);
  });

  it('should be defined', () => {
    expect(service).toBeDefined();
  });
});
