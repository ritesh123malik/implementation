/** @type {import('ts-jest').JestConfigWithTsJest} */
module.exports = {
    preset: 'ts-jest',
    testEnvironment: 'node',
    roots: ['<rootDir>/tests'],
    testMatch: ['**/*.test.ts'],
    // Allow jest to transform the problem ES-module libraries
    transformIgnorePatterns: [
        'node_modules/(?!(isomorphic-dompurify|@exodus/bytes)/)'
    ],
    setupFilesAfterEnv: ['<rootDir>/tests/setup.ts'],
    collectCoverageFrom: [
        'src/**/*.ts',
        '!src/scripts/**'
    ],
    coverageDirectory: 'coverage',
    coverageReporters: ['text', 'lcov'],
    // Increase global timeout just in case DB mocks or sequential integration tests take long
    testTimeout: 10000,
};

