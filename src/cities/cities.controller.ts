import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { CitiesService } from './cities.service';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';
import { ReadAccessGuard } from '../guards/read-access.guard';
import { PartnerEndpoint } from '../partners/openapi/partner-endpoint.decorator';
import { partnerSchemaRef } from '../partners/openapi/partner-openapi.schemas';
import type { CityDetailResponse, CityResponse } from './cities.types';
import { CreateCitiesBatchDto } from './dto/create-cities-batch.dto';
import { UpdateCityDto } from './dto/update-city.dto';
import { GetScrapedCitiesQueryDto } from './dto/get-scraped-cities-query.dto';
import { GetCitiesWithCinemasQueryDto } from './dto/get-cities-with-cinemas-query.dto';

@Controller('cities')
export class CitiesController {
  constructor(private readonly citiesService: CitiesService) {}

  @Get()
  @UseGuards(ReadAccessGuard)
  @PartnerEndpoint({
    tag: 'Miasta',
    summary: 'Lista miast',
    response: { type: 'array', items: partnerSchemaRef('City') },
  })
  getCities(): Promise<CityResponse[]> {
    return this.citiesService.getCities();
  }

  @Get('scraped')
  @UseGuards(InternalApiKeyGuard)
  getScrapedCities(
    @Query() query: GetScrapedCitiesQueryDto,
  ): Promise<number[]> {
    return this.citiesService.getScrapedCities(query);
  }

  @Get('with-cinemas')
  @UseGuards(InternalApiKeyGuard)
  getCitiesWithCinemas(
    @Query() query: GetCitiesWithCinemasQueryDto,
  ): Promise<CityResponse[]> {
    return this.citiesService.getCitiesWithCinemas(query.voivodeship);
  }

  @Get(':slug')
  @UseGuards(InternalApiKeyGuard)
  async getCityBySlug(
    @Param('slug') slug: string,
  ): Promise<CityDetailResponse> {
    const city = await this.citiesService.getCityBySlug(slug);
    if (!city) throw new NotFoundException(`City "${slug}" not found`);
    return city;
  }

  @Post('batch')
  @UseGuards(InternalApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  createCitiesBatch(@Body() dto: CreateCitiesBatchDto): Promise<void> {
    return this.citiesService.createCitiesBatch(dto.cities);
  }

  @Post(':slug')
  @UseGuards(InternalApiKeyGuard)
  @HttpCode(HttpStatus.OK)
  async updateCityBySlug(
    @Param('slug') slug: string,
    @Body() body: UpdateCityDto,
  ): Promise<CityResponse> {
    const city = await this.citiesService.updateCityBySlug(slug, body);
    if (!city) throw new NotFoundException(`City "${slug}" not found`);
    return city;
  }

  // REST-owy alias update'u dla panelu admina.
  @Patch(':slug')
  @UseGuards(InternalApiKeyGuard)
  async patchCityBySlug(
    @Param('slug') slug: string,
    @Body() body: UpdateCityDto,
  ): Promise<CityResponse> {
    const city = await this.citiesService.updateCityBySlug(slug, body);
    if (!city) throw new NotFoundException(`City "${slug}" not found`);
    return city;
  }
}
