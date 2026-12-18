pipeline {
    agent any

    options {
        timestamps()
        timeout(time: 30, unit: 'MINUTES')
    }

    stages {
        stage('Checkout') {
            steps {
                checkout scm
            }
        }
        stage('Build') {
            steps {
                sh 'echo "Building..."'
                // e.g. sh 'npm ci && npm run build'
            }
        }
        stage('Test') {
            steps {
                sh 'echo "Testing..."'
                // e.g. sh 'npm test'
            }
        }
        stage('Deploy') {
            when { branch 'production' }
            steps {
                sh 'echo "Deploying..."'
            }
        }
    }

    post {
        success { echo 'Pipeline succeeded' }
        failure { echo 'Pipeline failed' }
        always  { cleanWs() }
    }
}