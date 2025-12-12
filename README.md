# Система мониторинга линий электропередач

AI-система для мониторинга состояния виброгасителей, изоляторов и траверс на линиях электропередач.

## Структура проекта

```
power_line_monitoring_mpit/
├── services/                    # Микросервисы
│   ├── web-ui/                  # React frontend приложение
│   │   ├── public/              # Статические ресурсы
│   │   ├── src/                 # Исходный код
│   │   │   ├── components/      # Компоненты React
│   │   │   ├── pages/           # Страницы приложения
│   │   │   └── utils/           # Утилиты
│   │   ├── Dockerfile           # Docker конфигурация
│   │   └── nginx.conf           # Конфигурация Nginx
│   ├── api-gateway/             # Node.js backend API
│   │   ├── ai_service_client.js # Клиент для AI сервиса
│   │   ├── index.js             # Основной файл сервера
│   │   ├── metadata_handler.py  # Обработчик метаданных
│   │   └── Dockerfile           # Docker конфигурация
│   └── ai-service/              # Python AI сервис с YOLOv8 & SAM
│       ├── ai_service.py        # Основной файл сервиса
│       ├── inference.py         # Модуль вывода
│       ├── segmentation.py      # Модуль сегментации
│       ├── seg_file.py          # Обработка файлов сегментации
│       ├── requirements.txt     # Зависимости Python
│       └── Dockerfile           # Docker конфигурация
├── data/                        # Данные времени выполнения
│   ├── sessions/                # Хранилище данных сессий
│   └── uploads/                 # Хранилище загруженных файлов
├── models/                      # Файлы AI моделей
│   ├── sam_vit_b_01ec64.pth     # Модель SAM
│   └── yolov8s.pt               # Модель YOLOv8
├── train_notebooks/             # Ноутбуки для обучения моделей
│   └── SAM_ex.ipynb             # Пример обучения SAM
├── docker-compose.yml           # Конфигурация Docker Compose
├── Makefile                     # Make команды для управления проектом
├── package.json                 # Корневой package.json для управления workspace
└── .env.example                 # Пример конфигурации окружения
```

## Датасет

Ссылка на актуальный датасет:    
https://drive.google.com/drive/folders/1JF9xrlFlqRtP-wzt7cjsKnEum2wdKAhK?usp=sharing

## Быстрый старт

### Использование Docker (Рекомендуется)

1. **Клонирование репозитория**
   ```bash
   git clone <repository-url>
   cd power_line_monitoring_mpit
   ```

2. **Загрузка AI моделей**
   - Скачайте модель SAM: https://dl.fbaipublicfiles.com/segment_anything/sam_vit_b_01ec64.pth
   - Поместите её в директорию `models/`
   - Модель YOLOv8 уже должна быть в `models/yolov8s.pt`

3. **Настройка окружения**
   ```bash
   cp .env.example .env
   # Отредактируйте .env с вашей конфигурацией
   ```

4. **Запуск всех сервисов**
   ```bash
   npm start
   # или
   docker-compose up -d
   # или
   make build
   make up
   ```

5. **Доступ к приложению**
   - Web UI: http://localhost:80
   - API Gateway: http://localhost:5000
   - AI Service: http://localhost:5001

### Локальная разработка

1. **Установка зависимостей**
   ```bash
   npm run install:all
   ```

2. **Запуск всех сервисов в режиме разработки**
   ```bash
   npm run dev
   ```

3. **Разработка отдельных сервисов**
   ```bash
   # Только frontend
   npm run dev:web-ui
   
   # Только backend
   npm run dev:api-gateway
   
   # Только AI сервис
   npm run dev:ai-service
   ```

## Доступные скрипты

### npm скрипты
- `npm start` - Запуск всех сервисов с использованием Docker
- `npm stop` - Остановка всех Docker сервисов
- `npm run dev` - Запуск всех сервисов в режиме разработки
- `npm run build` - Сборка frontend приложения
- `npm run clean` - Очистка Docker контейнеров и томов
- `npm run logs` - Просмотр Docker логов
- `npm test` - Запуск всех тестов
- `npm run install:all` - Установка зависимостей для всех сервисов

### Make команды
- `make build` - Собрать все Docker образы
- `make up` - Запустить все сервисы
- `make down` - Остановить все сервисы
- `make restart` - Перезапустить все сервисы
- `make logs` - Показать логи всех сервисов
- `make clean` - Удалить все контейнеры и образы

## Docker сервисы

### Web UI
- **Порт**: 80
- **Технология**: React
- **Назначение**: Пользовательский интерфейс для загрузки и анализа изображений

### API Gateway
- **Порт**: 5000
- **Технология**: Node.js с Express
- **Назначение**: REST API для обработки файлов и управления сессиями

### AI Service
- **Порт**: 5001
- **Технология**: Python
- **Назначение**: Анализ изображений с использованием моделей YOLOv8 и SAM

## Сохранение данных

- **Сессии**: Сохраняются в `data/sessions/`
- **Загрузки**: Сохраняются в `data/uploads/`
- **AI модели**: Сохраняются в `models/`

## Конфигурация

Переменные окружения можно настроить в `.env`:

```env
REACT_APP_API_URL=http://127.0.0.1:5000
AI_SERVICE_URL=http://ai-service:5001
SERVER_PORT=5000
AI_SERVICE_PORT=5001
```

## AI модели

Система использует две основные AI модели:

1. **YOLOv8** - Обнаружение объектов для компонентов линий электропередач
2. **SAM (Segment Anything Model)** - Сегментация изображений для детального анализа

## Функции

- Загрузка и пакетная обработка изображений
- AI-обнаружение объектов и сегментация
- Управление сессиями и аналитика
- Интерактивная аннотация ограничивающих рамок
- Отслеживание состояния обработки в реальном времени
- Визуализация и экспорт результатов

## Технологический стек

- **Frontend**: React, Material-UI, React Router
- **Backend**: Node.js, Express, Multer
- **AI сервис**: Python, Ultralytics, OpenCV
- **Контейнеризация**: Docker, Docker Compose
- **Веб-сервер**: Nginx (для production)