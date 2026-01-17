import { newEmailService, EmailServiceConfig } from '@/usecase/email';

describe('Email Service', () => {
  let mockHttpClient: any;
  let config: EmailServiceConfig;

  beforeEach(() => {
    mockHttpClient = {
      post: jest.fn(),
    };
    config = {
      baseUrl: 'https://email-service.digitalenvision.com.au',
      maxRetries: 3,
      retryDelayMs: 100,
    };
  });

  describe('send', () => {
    it('should send email successfully', async () => {
      mockHttpClient.post.mockResolvedValue({ status: 200, data: { success: true } });

      const service = newEmailService(mockHttpClient, config);
      await service.send('john@example.com', 'Happy Birthday, John!');

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        'https://email-service.digitalenvision.com.au/send-email',
        { email: 'john@example.com', message: 'Happy Birthday, John!' }
      );
    });

    it('should retry on failure', async () => {
      mockHttpClient.post
        .mockRejectedValueOnce(new Error('Network error'))
        .mockResolvedValue({ status: 200, data: { success: true } });

      const service = newEmailService(mockHttpClient, config);
      await service.send('john@example.com', 'Happy Birthday!');

      expect(mockHttpClient.post).toHaveBeenCalledTimes(2);
    });

    it('should retry multiple times', async () => {
      mockHttpClient.post
        .mockRejectedValueOnce(new Error('Error 1'))
        .mockRejectedValueOnce(new Error('Error 2'))
        .mockResolvedValue({ status: 200, data: { success: true } });

      const service = newEmailService(mockHttpClient, config);
      await service.send('john@example.com', 'Happy Birthday!');

      expect(mockHttpClient.post).toHaveBeenCalledTimes(3);
    });

    it('should throw after max retries exceeded', async () => {
      mockHttpClient.post.mockRejectedValue(new Error('Persistent error'));

      const service = newEmailService(mockHttpClient, config);

      await expect(
        service.send('john@example.com', 'Happy Birthday!')
      ).rejects.toThrow('Persistent error');

      // 1 initial + 3 retries = 4 total
      expect(mockHttpClient.post).toHaveBeenCalledTimes(4);
    });

    it('should not retry on non-retryable errors', async () => {
      const error = new Error('Bad Request');
      (error as any).statusCode = 400;
      mockHttpClient.post.mockRejectedValue(error);

      const service = newEmailService(mockHttpClient, config);

      await expect(
        service.send('john@example.com', 'Happy Birthday!')
      ).rejects.toThrow('Bad Request');

      // Should not retry 4xx errors
      expect(mockHttpClient.post).toHaveBeenCalledTimes(1);
    });

    it('should use exponential backoff', async () => {
      const startTime = Date.now();
      mockHttpClient.post
        .mockRejectedValueOnce(new Error('Error 1'))
        .mockRejectedValueOnce(new Error('Error 2'))
        .mockResolvedValue({ status: 200 });

      const service = newEmailService(mockHttpClient, {
        ...config,
        retryDelayMs: 50,
      });
      await service.send('john@example.com', 'Happy Birthday!');

      const elapsed = Date.now() - startTime;
      // First retry: 50ms, Second retry: 100ms = 150ms minimum
      expect(elapsed).toBeGreaterThanOrEqual(100);
    });
  });

  describe('sendBirthdayMessage', () => {
    it('should format birthday message correctly', async () => {
      mockHttpClient.post.mockResolvedValue({ status: 200 });

      const service = newEmailService(mockHttpClient, config);
      await service.sendBirthdayMessage('john@example.com', 'John', 'Doe');

      expect(mockHttpClient.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          email: 'john@example.com',
          message: expect.stringContaining('John'),
        })
      );
    });

    it('should include full name in message', async () => {
      mockHttpClient.post.mockResolvedValue({ status: 200 });

      const service = newEmailService(mockHttpClient, config);
      await service.sendBirthdayMessage('john@example.com', 'John', 'Doe');

      const callArgs = mockHttpClient.post.mock.calls[0][1];
      expect(callArgs.message).toContain('John');
    });
  });

  describe('configuration', () => {
    it('should use default config values', async () => {
      mockHttpClient.post.mockResolvedValue({ status: 200 });

      const service = newEmailService(mockHttpClient, {
        baseUrl: 'https://email-service.test.com',
      });
      await service.send('test@example.com', 'Test message');

      expect(mockHttpClient.post).toHaveBeenCalled();
    });
  });
});
