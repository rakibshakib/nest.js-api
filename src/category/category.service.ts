import {
  ConflictException,
  Injectable,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { PrismaClientKnownRequestError } from '@prisma/client/runtime/client';
import { PrismaService } from 'src/prisma.service';
import { RedisService } from 'src/redis/redis.service';
import { CreateCategoryDto } from './dto/create-category.dto';
import {
  UpdateCategoryDto,
  UpdateCategoryStatusDto,
} from './dto/update-category.dto';

const CATEGORIES_CACHE_PREFIX = 'categories:';
const CATEGORIES_CACHE_TTL_SECONDS = 300;

type CategoryListResult = {
  data: Awaited<ReturnType<PrismaService['category']['findMany']>>;
  meta: {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
  };
};

@Injectable()
export class CategoryService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly redis: RedisService,
  ) {}

  private async invalidateCategoriesCache() {
    await this.redis.delByPattern(`${CATEGORIES_CACHE_PREFIX}*`);
  }

  async create(
    createCategoryDto: CreateCategoryDto,
    user: { sub: number; email: string },
  ) {
    try {
      const category = await this.prisma.category.create({
        data: {
          name: createCategoryDto.name,
          description: createCategoryDto.description,
          isActive: createCategoryDto.isActive ?? true,
          createdById: user.sub,
        },
      });

      await this.invalidateCategoriesCache();

      return {
        message: 'Category created successfully',
        content: category,
      };
    } catch (error: unknown) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Category name already exists');
      }

      throw new InternalServerErrorException('Failed to create category');
    }
  }

  async findAll(limit: number, page: number, all_services: boolean) {
    const cacheKey = `${CATEGORIES_CACHE_PREFIX}limit=${limit}:page=${page}:all=${all_services}`;

    const cached = await this.redis.get<CategoryListResult>(cacheKey);
    if (cached) {
      return cached;
    }

    const skip = (page - 1) * limit;

    // transaction for 2 queries to ensure consistency
    const [categories, total] = await this.prisma.$transaction([
      this.prisma.category.findMany({
        orderBy: {
          createdAt: 'desc',
        },
        take: limit,
        skip,
        include: {
          services: Boolean(all_services),
        },
      }),

      this.prisma.category.count(),
    ]);

    const totalPages = Math.ceil(total / limit);

    const result: CategoryListResult = {
      data: categories,
      meta: {
        total,
        page,
        limit,
        totalPages,
      },
    };

    await this.redis.set(cacheKey, result, CATEGORIES_CACHE_TTL_SECONDS);

    return result;
  }

  async filterCategories(categoryIds: number[]) {
    const categories = await this.prisma.category.findMany({
      where: {
        id: {
          in: categoryIds,
        },
        isActive: true,
      },
      select: {
        id: true,
      },
    });
    return categories;
  }

  async findOne(id: number) {
    const category = await this.prisma.category.findUnique({
      where: {
        id,
      },
      include: {
        services: true,
      },
    });

    if (!category) {
      throw new NotFoundException('Category not found');
    }
    return category;
  }

  async update(id: number, updateCategoryDto: UpdateCategoryDto) {
    try {
      const updatedCategory = await this.prisma.category.update({
        where: {
          id,
        },
        data: updateCategoryDto,
      });

      await this.invalidateCategoriesCache();

      return {
        message: 'Category updated successfully',
        content: updatedCategory,
      };
    } catch (error: unknown) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Category not found');
      }

      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2002'
      ) {
        throw new ConflictException('Category name already exists');
      }

      throw new InternalServerErrorException('Failed to update category');
    }
  }

  async updateStatus(
    id: number,
    updateCategoryStatusDto: UpdateCategoryStatusDto,
  ) {
    try {
      const updatedCategory = await this.prisma.category.update({
        where: {
          id,
        },
        data: {
          isActive: updateCategoryStatusDto.isActive,
        },
      });

      await this.invalidateCategoriesCache();

      return {
        message: 'Category status updated successfully',
        content: updatedCategory,
      };
    } catch (error: unknown) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Category not found');
      }

      throw new InternalServerErrorException(
        'Failed to update category status',
      );
    }
  }

  async remove(id: number) {
    try {
      const deletedCategory = await this.prisma.category.delete({
        where: {
          id,
        },
      });

      await this.invalidateCategoriesCache();

      return {
        message: 'Category deleted successfully',
        content: deletedCategory,
      };
    } catch (error: unknown) {
      if (
        error instanceof PrismaClientKnownRequestError &&
        error.code === 'P2025'
      ) {
        throw new NotFoundException('Category not found');
      }

      throw new InternalServerErrorException('Failed to delete category');
    }
  }
}
