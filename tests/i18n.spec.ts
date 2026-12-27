import fs from 'fs';
import path from 'path';

import { Test, TestingModule } from '@nestjs/testing';
import { plainToInstance } from 'class-transformer';
import Handlebars from 'handlebars';

import { I18nContext, I18nModule, I18nService, I18nLoader, i18nValidationMessage } from '../src';
import { I18nError } from '../src/i18n.error';
import { I18nMessageFormat } from '../src/utils';
import { PostsDto } from './app/dto/create-posts.dto';
import { I18nTranslations } from './generated/i18n.generated';

describe('i18n module', () => {
  let i18nService: I18nService<I18nTranslations>;
  let i18nLoader: I18nLoader;
  let moduleRef: TestingModule;

  beforeAll(async () => {
    moduleRef = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    i18nService = moduleRef.get(I18nService);
    i18nLoader = moduleRef.get(I18nLoader);
  });

  it('i18n service should be defined', async () => {
    expect(i18nService).toBeTruthy();
  });

  it('i18n service should return correct translation', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'en' })).toBe('Hello');
    expect(i18nService.translate('test.HELLO', { lang: 'nl' })).toBe('Hallo');
  });

  it('i18n service should fallback to the fallback language if none is provided', () => {
    expect(i18nService.translate('test.HELLO')).toBe('Hello');
  });

  it('i18n service should return nested translation', () => {
    expect(
      i18nService.translate('test.PRODUCT.NEW', {
        lang: 'en',
        args: [{ name: 'Test' }],
      }),
    ).toBe('New Product: Test');
    expect(
      i18nService.translate('test.PRODUCT.NEW', {
        lang: 'nl',
        args: [{ name: 'Test' }],
      }),
    ).toBe('Nieuw Product: Test');

    expect(
      i18nService.translate('test.PRODUCT.NEW', {
        lang: 'nl',
        args: { name: 'Test' },
      }),
    ).toBe('Nieuw Product: Test');
  });

  it('i18n service should return array translation', () => {
    expect(i18nService.translate('test.ARRAY.0', { lang: 'en' })).toBe('ONE');
    expect(i18nService.translate('test.ARRAY.1', { lang: 'en' })).toBe('TWO');
    expect(i18nService.translate('test.ARRAY.2', { lang: 'en' })).toBe('THREE');

    expect(i18nService.translate('test.ARRAY.0', { lang: 'nl' })).toBe('EEN');
    expect(i18nService.translate('test.ARRAY.1', { lang: 'nl' })).toBe('TWEE');
    expect(i18nService.translate('test.ARRAY.2', { lang: 'nl' })).toBe('DRIE');
  });

  it('i18n service should return objects array translation', () => {
    expect(
      i18nService.translate('test.OBJECTS_ARRAY.0.instructions', {
        lang: 'en',
      }),
    ).toBe('Please follow the link');
    expect(
      i18nService.translate('test.OBJECTS_ARRAY.1.nestedArrayInstructions.0.0.instructions', {
        lang: 'en',
      }),
    ).toBe('Please try again');

    expect(
      i18nService.translate('test.OBJECTS_ARRAY.0.instructions', {
        lang: 'uk',
      }),
    ).toBe('Будь ласка, перейдіть за посиланням');
    expect(
      i18nService.translate('test.OBJECTS_ARRAY.1.nestedArrayInstructions.0.0.instructions', {
        lang: 'uk',
      }),
    ).toBe('Будь ласка, спробуйте ще раз');
  });

  it('i18n service should support namespace separator overrides', () => {
    expect(
      i18nService.translate<any>('test:HELLO', {
        lang: 'en',
        nsSeparator: ':',
      }),
    ).toBe('Hello');
  });

  it('i18n service should support disabling key separator splitting', () => {
    expect(
      i18nService.translate<any>('test.HELLO', {
        lang: 'en',
        keySeparator: false,
      }),
    ).toBe('test.HELLO');
  });

  it('i18n service should join array values when joinArrays is set', () => {
    expect(
      i18nService.translate<any>('test.ARRAY', {
        lang: 'en',
        joinArrays: ', ',
      }),
    ).toBe('ONE, TWO, THREE');
  });

  it('i18n service should return key for structured values when returnObjects is false', () => {
    expect(
      i18nService.translate<any>('test.ARRAY', {
        lang: 'en',
        returnObjects: false,
      }),
    ).toBe('test.ARRAY');
  });

  it('i18n service should return arrays by default for structured values', () => {
    expect(i18nService.translate<any>('test.ARRAY', { lang: 'en' })).toEqual([
      'ONE',
      'TWO',
      'THREE',
    ]);
  });

  it('i18n service should use module-level joinArrays option', async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          joinArrays: ' | ',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    const scopedI18n = module.get<I18nService<I18nTranslations>>(I18nService);

    expect(scopedI18n.translate('test.ARRAY', { lang: 'en' })).toBe('ONE | TWO | THREE');

    await module.close();
  });

  describe('returnEmptyString', () => {
    const translations = {
      en: { test: { EMPTY: '', HELLO: 'Hello' } },
      nl: { test: { EMPTY: '', HELLO: 'Hallo' } },
    };

    const createService = async (options: { returnEmptyString?: boolean } = {}) => {
      const module = await Test.createTestingModule({
        imports: [
          I18nModule.forRoot({
            fallbackLanguage: 'en',
            ...options,
            loaderOptions: {
              path: path.join(__dirname, '/i18n/'),
            },
          }),
        ],
      }).compile();

      const service = module.get<I18nService>(I18nService);
      await service.refresh(translations, Object.keys(translations));

      return { module, service };
    };

    it('returns an empty string by default', async () => {
      const { module, service } = await createService();

      expect(service.translate('test.EMPTY', { lang: 'en' })).toBe('');
      expect(service.translate('test.EMPTY', { lang: 'nl' })).toBe('');

      await module.close();
    });

    it('returns the key when the module-level option is false', async () => {
      const { module, service } = await createService({ returnEmptyString: false });

      expect(service.translate('test.EMPTY', { lang: 'en' })).toBe('test.EMPTY');
      expect(service.translate('test.EMPTY', { lang: 'nl' })).toBe('test.EMPTY');
      expect(service.translate('test.HELLO', { lang: 'nl' })).toBe('Hallo');

      await module.close();
    });

    it('prefers defaultValue over the key when the option is false', async () => {
      const { module, service } = await createService({ returnEmptyString: false });

      expect(service.translate('test.EMPTY', { lang: 'en', defaultValue: 'fallback' })).toBe(
        'fallback',
      );

      await module.close();
    });

    it('translate options should override the module-level option', async () => {
      const { module, service } = await createService({ returnEmptyString: false });

      expect(service.translate('test.EMPTY', { lang: 'en', returnEmptyString: true })).toBe('');

      await module.close();
    });

    it('translate options can disable it per call', async () => {
      const { module, service } = await createService();

      expect(service.translate('test.EMPTY', { lang: 'en', returnEmptyString: false })).toBe(
        'test.EMPTY',
      );

      await module.close();
    });
  });

  it('translate options should override module-level returnObjects option', async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          returnObjects: false,
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    const scopedI18n = module.get<I18nService<I18nTranslations>>(I18nService);

    expect(scopedI18n.translate('test.ARRAY', { lang: 'en' })).toBe('test.ARRAY');
    expect(
      scopedI18n.translate('test.ARRAY', {
        lang: 'en',
        returnObjects: true,
      }),
    ).toEqual(['ONE', 'TWO', 'THREE']);

    await module.close();
  });

  it('translate options should override module-level namespace separator option', async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          nsSeparator: ':',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    const scopedI18n = module.get<I18nService<I18nTranslations>>(I18nService);

    expect(scopedI18n.translate('test:HELLO' as any, { lang: 'en' })).toBe('Hello');
    expect(
      scopedI18n.translate('test:HELLO' as any, {
        lang: 'en',
        nsSeparator: false,
      }),
    ).toBe('test:HELLO');

    await module.close();
  });

  it('i18n service should return fallback translation', () => {
    expect(i18nService.translate('test.ENGLISH', { lang: 'nl' })).toBe('English');
  });

  it('i18n service should load global translations for every language', () => {
    expect(i18nService.translate('APP_NAME' as any, { lang: 'en' })).toBe('BLA');
    expect(i18nService.translate('APP_NAME' as any, { lang: 'nl' })).toBe('BLA');
    expect(i18nService.translate('APP_NAME' as any, { lang: 'uk' })).toBe('BLA');
  });

  it('i18n service should fallback when a key exists only in the fallback language', () => {
    expect(i18nService.translate('test.ONLY_EN_KEY', { lang: 'nl' })).toBe(
      'this key only exists in en lang',
    );
  });

  it('i18n service should return fallback translation if language not registered', () => {
    expect(i18nService.translate('test.ENGLISH', { lang: 'es' })).toBe('English');
  });

  it('i18n service should fallback to base lang if language is not registered', () => {
    expect(i18nService.translate('test.ENGLISH', { lang: 'de-AT' })).toBe('Englisch');
  });

  it('i18n service should fallback to base lang if translation does not exist', () => {
    expect(i18nService.translate('test.ENGLISH', { lang: 'de-DE' })).toBe('Englisch');
  });

  it('i18n service should fallback to base sub region if translation does not exist', () => {
    expect(
      i18nService.translate('test.CURRENT_LANGUAGE', {
        lang: 'de-DE-bavarian',
      }),
    ).toBe('de-DE');
  });

  it('i18n service should not load the custom file', () => {
    expect(i18nService.translate<any>('test.custom', { lang: 'en' })).toBe('test.custom');
  });

  it('i18n service should return supported languages', () => {
    expect(i18nService.getSupportedLanguages()).toEqual([
      'de',
      'de-DE',
      'en',
      'fr',
      'nl',
      'pt-BR',
      'ru',
      'uk',
      'zh-CN',
      'zh-TW',
    ]);
  });

  it('i18n service should return translations', () => {
    expect(Object.keys(i18nService.getTranslations())).toEqual([
      'de',
      'de-DE',
      'en',
      'fr',
      'nl',
      'pt-BR',
      'ru',
      'uk',
      'zh-CN',
      'zh-TW',
    ]);
  });

  it('i18n service should return key if lang is debug', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'debug' })).toBe('test.HELLO');
  });

  it('i18n service should use defaultValue if translation is missing', () => {
    expect(
      i18nService.translate<any>('test.missing', {
        lang: 'bla',
        defaultValue: 'the translation is missing, nested: $t(test.HELLO), arg: {hello}',
        args: { hello: 'world' },
      }),
    ).toBe('the translation is missing, nested: Hello, arg: world');
  });

  it('i18n service should use defaultValue if translation is missing for nested keys', () => {
    const result = i18nService.translate<any>('test.missing.nested.keys', {
      defaultValue: 'the translation is missing, nested: $t(test.HELLO), arg: {hello}',
      args: { hello: 'world' },
    });
    expect(result).toBe('the translation is missing, nested: Hello, arg: world');
  });

  describe('multi-level nested translations', () => {
    let module: TestingModule;
    let service: I18nService;

    beforeAll(async () => {
      module = await Test.createTestingModule({
        imports: [
          I18nModule.forRoot({
            fallbackLanguage: 'en',
            loaderOptions: {
              path: path.join(__dirname, '/i18n/'),
            },
          }),
        ],
      }).compile();

      service = module.get<I18nService>(I18nService);
      await service.refresh(
        {
          en: {
            test: {
              GREETING: 'Hello {name}',
              WELCOME: '$t(test.GREETING, {{ "name": "{name}" }}), welcome',
              PAGE: { TITLE: 'Home: $t(test.WELCOME, {{ "name": "{name}" }})' },
              SELF: 'Self: $t(test.SELF)',
              PING: 'Ping $t(test.PONG)',
              PONG: 'Pong $t(test.PING)',
            },
          },
        },
        ['en'],
      );
    });

    afterAll(async () => {
      await module.close();
    });

    it('i18n service should resolve nested translations inside nested translations', () => {
      expect(service.translate('test.PAGE.TITLE', { lang: 'en', args: { name: 'Toon' } })).toBe(
        'Home: Hello Toon, welcome',
      );
      expect(service.translate('test.PAGE', { lang: 'en', args: { name: 'Toon' } })).toEqual({
        TITLE: 'Home: Hello Toon, welcome',
      });
    });

    it('i18n service should stop at circular nested translations', () => {
      const warnSpy = jest.spyOn((service as any).logger, 'warn').mockImplementation(() => {});

      expect(service.translate('test.SELF', { lang: 'en', args: {} })).toBe('Self: ');
      expect(service.translate('test.PING', { lang: 'en', args: {} })).toBe('Ping Pong ');
      expect(warnSpy).toHaveBeenCalledWith(
        'Circular nested translation "test.PING" found while translating "test.PING".',
      );

      warnSpy.mockRestore();
    });
  });

  describe('when the lang option is undefined', () => {
    const lang: string | undefined = undefined;
    let context: I18nContext;

    beforeAll(() => {
      context = new I18nContext(
        'nl',
        i18nService as unknown as I18nService,
        moduleRef.get(I18nMessageFormat),
      );
    });

    it('i18n service should use the language of the current context', async () => {
      await I18nContext.createAsync(context, async () => {
        expect(i18nService.translate('test.HELLO', { lang })).toBe('Hallo');
      });
    });

    it('i18n service should use the fallback language without a context', () => {
      expect(i18nService.translate('test.HELLO', { lang })).toBe('Hello');
    });

    it('i18n context should use its own language', () => {
      expect(context.translate<any>('test.HELLO', { lang })).toBe('Hallo');
    });

    it('handlebars helper should use the language of the current context', async () => {
      const hbs = Handlebars.create();
      hbs.registerHelper('t', i18nService.hbsHelper);
      const template = hbs.compile("{{t 'test.HELLO'}}");

      await I18nContext.createAsync(context, async () => {
        expect(template({})).toBe('Hallo');
        expect(template({ i18nLang: 'en' })).toBe('Hello');
      });
      expect(template({})).toBe('Hello');
    });
  });

  it('i18n service should throw on missing translation even when logging is disabled', async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          logging: false,
          throwOnMissingKey: true,
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    const strictI18n = module.get<I18nService<any>>(I18nService) as I18nService<any>;

    expect(() => (strictI18n as any).translate('test.missing', { lang: 'nl' })).toThrow(I18nError);

    await module.close();
  });

  it('i18n service should support uppercase transform pipes in templates', () => {
    expect(
      i18nService.translate<any>('test.PIPE_UPPERCASE', {
        lang: 'en',
        args: { name: 'john doe' },
      }),
    ).toBe('Hello, JOHN DOE!');
  });

  it('i18n service should support chained transform pipes in templates', () => {
    expect(
      i18nService.translate<any>('test.PIPE_CHAIN', {
        lang: 'en',
        args: { name: 'john doe' },
      }),
    ).toBe('Hello, John doe!');
  });

  it('i18n service should ignore unknown transform pipes', () => {
    expect(
      i18nService.translate<any>('test.PIPE_UNKNOWN', {
        lang: 'en',
        args: { name: 'john doe' },
      }),
    ).toBe('Hello, john doe!');
  });

  it('i18n service should handle normal and transformed placeholders together', () => {
    expect(
      i18nService.translate<any>('test.PIPE_MIXED', {
        lang: 'en',
        args: { title: 'Mr.', name: 'john doe' },
      }),
    ).toBe('Hello, Mr. JOHN DOE!');
  });

  it('i18n context should support ICU select and plural formatting when enabled', async () => {
    const icuModule = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          useICU: true,
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    const icuService = icuModule.get<I18nService<I18nTranslations>>(I18nService);
    const icuMessageFormat = icuModule.get(I18nMessageFormat);
    const i18nContext = new I18nContext('en', icuService, icuMessageFormat);

    expect(
      i18nContext.translate<any>('test.ICU_MESSAGE', {
        args: { GENDER: 'female', COUNT: 2 },
      }),
    ).toBe('She sent 2 messages');

    expect(
      i18nContext.translate<any>('test.ICU_MESSAGE', {
        args: { GENDER: 'male', COUNT: 1 },
      }),
    ).toBe('He sent 1 message');

    await icuModule.close();
  });

  it('i18n service should NOT return translation from subfolders by default', () => {
    expect(i18nService.translate<any>('subfolder.sub-test.HELLO')).toBe('subfolder.sub-test.HELLO');
  });

  describe('i18n should refresh manually', () => {
    const newTranslationPath = path.join(__dirname, '/i18n/nl/test2.json');
    const newLanguagePath = path.join(__dirname, '/i18n/es/');

    afterAll(async () => {
      try {
        fs.unlinkSync(newTranslationPath);
      } catch (e) {
        // ignore
      }
      try {
        fs.rmdirSync(newLanguagePath);
      } catch (e) {
        // ignore
      }
    });

    it('i18n should refresh translations and languages', async () => {
      const loadSpy = jest.spyOn(i18nLoader, 'load');
      const languagesSpy = jest.spyOn(i18nLoader, 'languages');
      await i18nService.refresh();
      expect(loadSpy).toHaveBeenCalled();
      expect(languagesSpy).toHaveBeenCalled();
    });

    it('i18n should load new translations', async () => {
      fs.writeFileSync(newTranslationPath, JSON.stringify({ WORLD: 'wereld' }), 'utf8');
      await i18nService.refresh();
      const translation = i18nService.translate<any>('test2.WORLD', {
        lang: 'nl',
      });
      expect(translation).toEqual('wereld');
    });

    it('i18n should load new languages', async () => {
      try {
        fs.mkdirSync(newLanguagePath);
      } catch (e) {
        // ignore
      }
      await i18nService.refresh();
      const languages = i18nService.getSupportedLanguages();
      expect(languages).toContain('es');
      const translations = i18nService.getTranslations();
      expect(Object.keys(translations)).toContain('es');
    });
  });
});

describe('i18n module without trailing slash in path', () => {
  let i18nService: I18nService<I18nTranslations>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    i18nService = module.get(I18nService);
  });

  it('i18n service should be defined', async () => {
    expect(i18nService).toBeTruthy();
  });

  it('i18n service should return correct translation', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'en' })).toBe('Hello');
    expect(i18nService.translate('test.HELLO', { lang: 'nl' })).toBe('Hallo');
  });

  it('i18n service should return key if translation is not found', () => {
    expect(i18nService.translate<any>('NOT_EXISTING_KEY', { lang: 'en' })).toBe('NOT_EXISTING_KEY');
  });
});

describe('i18n module loads custom files', () => {
  let i18nService: I18nService<I18nTranslations>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
            filePattern: '*.custom',
          },
        }),
      ],
    }).compile();

    i18nService = module.get(I18nService);
  });

  it('i18n service should be defined', () => {
    expect(i18nService).toBeTruthy();
  });

  it('i18n service should return correct translation', () => {
    expect(i18nService.translate<any>('test.custom', { lang: 'en' })).toBe('my custom text');
  });

  it('i18n service should not load the custom file', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'en' })).toBe('test.HELLO');
  });
});

describe('i18n module loads custom files with wrong file pattern', () => {
  let i18nService: I18nService<I18nTranslations>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
            filePattern: 'custom',
          },
        }),
      ],
    }).compile();
    i18nService = module.get(I18nService);
  });

  it('i18n service should be defined', async () => {
    expect(i18nService).toBeTruthy();
  });

  it('i18n service should return correct translation', () => {
    expect(i18nService.translate<any>('test.custom', { lang: 'en' })).toBe('my custom text');
  });

  it('i18n service should not load the custom file', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'en' })).toBe('test.HELLO');
  });
});

describe('i18n module with loader watch', () => {
  let i18nService: I18nService<I18nTranslations>;
  let i18nLoader: I18nLoader;

  const newTranslationPath = path.join(__dirname, '/i18n/nl/test2.json');
  const invalidTranslationPath = path.join(__dirname, '/i18n/nl/invalid.json');
  const newLanguagePath = path.join(__dirname, '/i18n/de/');
  let i18nModule: TestingModule;
  beforeAll(async () => {
    i18nModule = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
            watch: true,
          },
        }),
      ],
    }).compile();

    i18nService = i18nModule.get(I18nService);
    i18nLoader = i18nModule.get(I18nLoader);
  });

  afterAll(async () => {
    await i18nModule.close();
    try {
      fs.unlinkSync(newTranslationPath);
    } catch (e) {
      // ignore
    }
    try {
      fs.unlinkSync(invalidTranslationPath);
    } catch (e) {
      // ignore
    }
    try {
      fs.rmdirSync(newLanguagePath);
    } catch (e) {
      // ignore
    }
  });

  it('i18n should load before init finished', async () => {
    const translation = i18nService.translate('test.HELLO', {
      lang: 'nl',
    });
    expect(translation).toEqual('Hallo');
  });

  it('i18n should load new translations', async () => {
    fs.writeFileSync(newTranslationPath, JSON.stringify({ WORLD: 'wereld' }), 'utf8');
    await new Promise((resolve) => setTimeout(resolve, 500));
    const translation = i18nService.translate<any>('test2.WORLD', {
      lang: 'nl',
    });
    expect(translation).toEqual('wereld');
  });

  it('i18n should load new languages', async () => {
    try {
      fs.mkdirSync(newLanguagePath);
    } catch (e) {
      // ignore
    }
    await new Promise((resolve) => setTimeout(resolve, 500));
    const languages = i18nService.getSupportedLanguages();
    expect(languages).toContain('de');
    const translations = i18nService.getTranslations();
    expect(Object.keys(translations)).toContain('de');
  });

  it('i18n should ignore invalid json changes and recover on next valid change', async () => {
    fs.writeFileSync(invalidTranslationPath, '{"BROKEN":', 'utf8');
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(i18nService.translate('test.HELLO', { lang: 'nl' })).toEqual('Hallo');

    fs.writeFileSync(invalidTranslationPath, JSON.stringify({ RECOVERED: 'werkt' }), 'utf8');
    await new Promise((resolve) => setTimeout(resolve, 500));

    expect(i18nService.translate<any>('invalid.RECOVERED', { lang: 'nl' })).toEqual('werkt');
  });
});

describe('i18n module with fallbacks', () => {
  let i18nService: I18nService<I18nTranslations>;

  beforeAll(async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          fallbacks: {
            'en-CA': 'fr',
            'en-*': 'en',
            'fr-*': 'fr',
            'en_*': 'en',
            'fr_*': 'fr',
            pt: 'pt-BR',
          },
          loaderOptions: {
            path: path.join(__dirname, '/i18n'),
          },
          typesOutputPath: path.join(__dirname, '/generated/i18n.generated.ts'),
        }),
      ],
    }).compile();

    const app = module.createNestApplication();
    await app.init();

    i18nService = module.get(I18nService);
  });

  it('i18n service should be defined', async () => {
    expect(i18nService).toBeTruthy();
  });

  it('i18n service should return english translation', () => {
    expect(i18nService.translate('test.HELLO')).toBe('Hello');
    expect(i18nService.translate('test.HELLO', { lang: 'en' })).toBe('Hello');
    expect(i18nService.translate('test.HELLO', { lang: 'en-US' })).toBe('Hello');
    expect(i18nService.translate('test.HELLO', { lang: 'en_US' })).toBe('Hello');
  });

  it('i18n service should return dutch translation', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'nl' })).toBe('Hallo');
  });

  it('i18n service should return french translation', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'fr' })).toBe('Bonjour');
    expect(i18nService.translate('test.HELLO', { lang: 'fr-BE' })).toBe('Bonjour');
    expect(i18nService.translate('test.HELLO', { lang: 'fr_BE' })).toBe('Bonjour');
    expect(i18nService.translate('test.HELLO', { lang: 'en-CA' })).toBe('Bonjour');
  });

  it('i18n service should return portuguese-brazil translation', () => {
    expect(i18nService.translate('test.HELLO', { lang: 'pt' })).toBe('Olá');
    expect(i18nService.translate('test.HELLO', { lang: 'pt-BR' })).toBe('Olá');
  });

  it('i18n service should return translation with . in key', () => {
    expect(i18nService.translate('test.dot.test')).toBe('test');
  });

  it('should santize values from pipe caharacters', () => {
    expect(
      i18nValidationMessage<I18nTranslations>('test.HELLO')({
        value: 'example|||',
        constraints: [],
        targetName: 'string',
        property: 'string',
        object: {},
      }),
    ).toBe('test.HELLO|{"value":"example","constraints":[]}');
  });

  it('i18n service should return correct plural form', async () => {
    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'en',
        args: { count: 0 },
      }),
    ).toBe('Never');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'en',
        args: { count: 1 },
      }),
    ).toBe('Every day');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'en',
        args: { count: 5 },
      }),
    ).toBe('Every 5 days');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'ru',
        args: { count: 1 },
      }),
    ).toBe('1 день');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'ru',
        args: { count: 3 },
      }),
    ).toBe('3 дня');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'ru',
        args: { count: 7 },
      }),
    ).toBe('7 дней');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'ru',
        args: { count: 25 },
      }),
    ).toBe('25 дней');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'uk',
        args: { count: 1 },
      }),
    ).toBe('1 день');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'uk',
        args: { count: 2 },
      }),
    ).toBe('2 дні');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'uk',
        args: { count: 9 },
      }),
    ).toBe('9 днів');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'uk',
        args: { count: 22 },
      }),
    ).toBe('22 дні');

    expect(
      await i18nService.translate('test.day_interval', {
        lang: 'uk',
        args: { count: 1.5 },
      }),
    ).toBe('1.5 дня');
  });

  it('i18n service should fall back to the "other" plural form when the selected category is missing', async () => {
    const module = await Test.createTestingModule({
      imports: [
        I18nModule.forRoot({
          fallbackLanguage: 'en',
          loaderOptions: {
            path: path.join(__dirname, '/i18n/'),
          },
        }),
      ],
    }).compile();

    const service = module.get<I18nService>(I18nService);
    await service.refresh(
      {
        en: { test: { messages: { zero: 'No messages', other: 'Messages: {count}' } } },
        pl: {
          test: {
            messages: {
              one: '{count} wiadomość',
              few: '{count} wiadomości',
              other: '{count} wiadomości',
            },
          },
        },
      },
      ['en', 'pl'],
    );

    expect(service.translate('test.messages', { lang: 'en', args: { count: 0 } })).toBe(
      'No messages',
    );
    expect(service.translate('test.messages', { lang: 'en', args: { count: 1 } })).toBe(
      'Messages: 1',
    );
    expect(service.translate('test.messages', { lang: 'pl', args: { count: 1 } })).toBe(
      '1 wiadomość',
    );
    expect(service.translate('test.messages', { lang: 'pl', args: { count: 7 } })).toBe(
      '7 wiadomości',
    );

    await module.close();
  });

  it('i18nService should correctly return validation errors from @ValidateNested()', async () => {
    const dto = plainToInstance(PostsDto, {
      posts: [{ title: 1, body: 'test body' }],
    });

    const validationResult = await i18nService.validate(dto);

    expect(validationResult).toEqual([
      {
        constraints: {},
        property: 'posts',
        target: { posts: [{ body: 'test body', title: 1 }] },
        value: [{ body: 'test body', title: 1 }],
        children: [
          {
            children: [
              {
                children: [],
                constraints: {
                  isString: 'The value of title cannot be 1',
                },
                property: 'title',
                target: { body: 'test body', title: 1 },
                value: 1,
              },
            ],
            constraints: {},
            property: '0',
            target: [{ body: 'test body', title: 1 }],
            value: { body: 'test body', title: 1 },
          },
        ],
      },
    ]);
  });

  it('i18nService.validate should throw clear error if class-validator is unavailable', async () => {
    const spy = jest
      .spyOn(i18nService as any, 'getClassValidatorValidate')
      .mockRejectedValueOnce(
        new I18nError(
          'class-validator is required when using i18n validation features. Install it with: npm install class-validator',
        ),
      );

    await expect(i18nService.validate({})).rejects.toThrow(
      'class-validator is required when using i18n validation features. Install it with: npm install class-validator',
    );

    spy.mockRestore();
  });
});
