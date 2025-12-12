require('dotenv').config()
/**
 * Клиент сервиса искусственного интеллекта
 * Предоставляет понятный интерфейс для взаимодействия со службой логического вывода искусственного интеллекта
 */

const fetch = require('node-fetch');

class AIServiceClient {
  constructor(aiServiceUrl) {
    this.aiServiceUrl = process.env.AI_SERVICE_URL || 'http://localhost:5001';
  }

/**
  * Запустить анализ изображения для сеанса
  * @param {string} SessionID - Идентификатор сеанса для анализа
  * @param {boolean} segmentationEnabled - Нужно ли выполнять сегментацию
  * @returns {Promise<Object>} Ответ на анализ
  */
  async analyzeSession(sessionId, segmentationEnabled = true) {
    try {
      const response = await fetch(`${this.aiServiceUrl}/analyze/${sessionId}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          segmentation_enabled: segmentationEnabled
        })
      });

      if (!response.ok) {
        throw new Error(`AI service returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error triggering AI analysis for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Получение результатов анализа для сеанса
   * @param {string} sessionId - Идентификатор сеанса для получения результатов
   * @returns {Promise<Object>} Данные результатов
   */
  async getResults(sessionId) {
    try {
      const response = await fetch(`${this.aiServiceUrl}/results/${sessionId}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Results not found');
        }
        throw new Error(`AI service returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error getting AI results for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Получение статуса анализа для сеанса
   * @param {string} sessionId - Идентификатор сеанса, для которого требуется получить статус
   * @returns {Promise<Object>} Статус
   */
  async getStatus(sessionId) {
    try {
      const response = await fetch(`${this.aiServiceUrl}/status/${sessionId}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Session not found');
        }
        throw new Error(`AI service returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error getting AI status for session ${sessionId}:`, error);
      throw error;
    }
 }

  /**
   * Проверка работоспособности сервиса ИИ
   * @returns {Promise<Object>} Статус состояния
   */
  async healthCheck() {
    try {
      const response = await fetch(`${this.aiServiceUrl}/health`);

      if (!response.ok) {
        throw new Error(`AI service returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error('Error checking AI service health:', error);
      throw error;
    }
  }

  /**
   * Получить статус сегментации для сеанса
   * @param {string} sessionId - Идентификатор сеанса для получения статуса сегментации
   * @returns {Promise<Object>} Статус сегментации
   */
  async getSegmentationStatus(sessionId) {
    try {
      const response = await fetch(`${this.aiServiceUrl}/segmentation-status/${sessionId}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Segmentation status not found');
        }
        throw new Error(`AI service returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error getting segmentation status for session ${sessionId}:`, error);
      throw error;
    }
  }

  /**
   * Получение общего статуса обработки для сеанса (обнаружение + сегментация)
   * @param {string} sessionId - Идентификатор сеанса для получения общего статуса для
   * @returns {Promise<Object>} Данные об общем статусе
   */
  async getOverallStatus(sessionId) {
    try {
      const response = await fetch(`${this.aiServiceUrl}/overall-status/${sessionId}`);

      if (!response.ok) {
        if (response.status === 404) {
          throw new Error('Session not found');
        }
        throw new Error(`AI service returned status ${response.status}`);
      }

      return await response.json();
    } catch (error) {
      console.error(`Error getting overall status for session ${sessionId}:`, error);
      throw error;
    }
  }
}

module.exports = AIServiceClient;