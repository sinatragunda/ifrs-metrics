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
        stage('Install') {
            steps {
                sh 'npm ci'
            }
        }
        stage('Build') {
            steps {
                sh 'echo "Building..."'
                sh 'npm run build'
            }
        }
        stage('Test') {
            steps {
                sh 'echo "Testing  IFRS Metrics UI Application..."'
                // e.g. sh 'npm test'
            }
        }
        stage('Deploy') {
            when { branch 'production' }
            steps {
                sh 'echo "Deploying IFRS Metrics UI Application.."'
                sh 'npm run dev'
            }
        }
    }

    post {
        success { echo 'Pipeline succeeded' }
        failure { echo 'Pipeline failed' }
        always  { cleanWs() }
    }
}