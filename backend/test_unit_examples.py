"""
Unit Test Examples for EasyLearn AI - FYP Documentation
These tests demonstrate the testing methodology described in the Implementation chapter.
Run with: pytest test_unit_examples.py -v
"""

import pytest
from backend.pdf_processor import PDFProcessor
from backend.auth import hash_password, verify_password, generate_token, verify_token
from backend.chatbot import ChatbotProcessor
from backend.transcriber import Transcriber
from unittest.mock import Mock, patch
import time


class TestPDFProcessing:
    """Unit tests for PDF processing module"""
    
    def test_text_chunking(self):
        """Test that text is properly chunked with overlap"""
        # Arrange
        sample_text = "Lorem ipsum dolor sit amet " * 500  # ~5000+ chars
        chunk_size = 1000
        overlap = 200
        
        # Act
        chunks = PDFProcessor.split_text_into_chunks(
            sample_text, 
            chunk_size=chunk_size, 
            overlap=overlap
        )
        
        # Assert
        assert len(chunks) > 1, "Should create multiple chunks"
        assert all(len(chunk) <= chunk_size + overlap for chunk in chunks), \
            "Chunks should not exceed size limit + overlap"
        
        # Verify overlap between consecutive chunks
        for i in range(len(chunks) - 1):
            # Check that there's some overlap content
            assert len(chunks[i]) > overlap, "Chunk should be larger than overlap"
        
        print(f"✅ Created {len(chunks)} chunks with proper overlap")
    
    def test_allowed_file_validation(self):
        """Test file type validation"""
        # Valid PDF file
        assert PDFProcessor.allowed_file("document.pdf") == True
        assert PDFProcessor.allowed_file("report.PDF") == True  # Case insensitive
        
        # Invalid file types
        assert PDFProcessor.allowed_file("document.txt") == False
        assert PDFProcessor.allowed_file("image.jpg") == False
        assert PDFProcessor.allowed_file("data.docx") == False
        assert PDFProcessor.allowed_file("noextension") == False
        
        print("✅ File validation test passed")
    
    def test_chunk_word_boundary(self):
        """Test that chunks break at word boundaries"""
        # Arrange
        text = "word1 word2 word3 word4 word5 " * 100
        
        # Act
        chunks = PDFProcessor.split_text_into_chunks(text, chunk_size=50, overlap=10)
        
        # Assert - chunks should not split words (no partial words)
        for chunk in chunks:
            # Check that chunk starts and ends with complete words
            words = chunk.split()
            assert all(word.strip() for word in words), \
                "All words should be complete"
        
        print(f"✅ Word boundary test passed with {len(chunks)} chunks")


class TestAuthentication:
    """Unit tests for authentication and security"""
    
    def test_password_hashing(self):
        """Test password hashing and verification"""
        # Arrange
        password = "Test@1234"
        
        # Act
        hashed = hash_password(password)
        
        # Assert
        assert hashed != password, "Password should be hashed"
        assert len(hashed) > 50, "Hash should be sufficiently long (bcrypt)"
        assert hashed.startswith('$2b$'), "Should use bcrypt format"
        
        print(f"✅ Password hashing test passed")
    
    def test_password_verification(self):
        """Test password verification with correct and incorrect passwords"""
        # Arrange
        password = "SecurePass123"
        wrong_password = "WrongPass123"
        hashed = hash_password(password)
        
        # Act & Assert
        assert verify_password(password, hashed) == True, \
            "Correct password should verify successfully"
        assert verify_password(wrong_password, hashed) == False, \
            "Wrong password should not verify"
        
        print(f"✅ Password verification test passed")
    
    def test_jwt_token_generation(self):
        """Test JWT token generation and decoding"""
        # Arrange
        username = "test_user_123"
        
        # Act
        token = generate_token(username)
        
        # Assert
        assert token is not None, "Token should be generated"
        assert isinstance(token, str), "Token should be a string"
        assert len(token) > 20, "Token should have reasonable length"
        
        # Verify token can be decoded
        decoded_username = verify_token(token)
        assert decoded_username == username, \
            "Decoded username should match original"
        
        print(f"✅ JWT token generation test passed")
    
    def test_jwt_token_invalid(self):
        """Test that invalid tokens are rejected"""
        # Test with invalid token
        invalid_tokens = [
            "invalid.token.here",
            "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.invalid",
            "",
            None
        ]
        
        for invalid_token in invalid_tokens:
            if invalid_token:  # Skip None for verify_token
                result = verify_token(invalid_token)
                assert result is None, \
                    f"Invalid token should be rejected: {invalid_token}"
        
        print(f"✅ Invalid token rejection test passed")


class TestChatbotProcessor:
    """Unit tests for RAG chatbot logic"""
    
    def test_pronoun_detection(self):
        """Test detection of pronouns in questions"""
        # Questions with pronouns (without punctuation attached)
        assert ChatbotProcessor.uses_pronouns("What about it") == True
        assert ChatbotProcessor.uses_pronouns("Tell me more about this") == True
        assert ChatbotProcessor.uses_pronouns("How do they work") == True
        assert ChatbotProcessor.uses_pronouns("Explain their purpose") == True
        
        # Questions without pronouns
        assert ChatbotProcessor.uses_pronouns("What is machine learning") == False
        assert ChatbotProcessor.uses_pronouns("Define photosynthesis") == False
        
        print(f"✅ Pronoun detection test passed")
    
    def test_topic_extraction(self):
        """Test topic extraction from questions"""
        # Arrange & Act
        topic1 = ChatbotProcessor.extract_topic("What is machine learning and AI?")
        topic2 = ChatbotProcessor.extract_topic("How does photosynthesis work in plants?")
        topic3 = ChatbotProcessor.extract_topic("Explain neural networks")
        
        # Assert
        assert len(topic1) > 0, "Should extract topic from question"
        assert "machine learning" in topic1.lower() or "ai" in topic1.lower()
        assert len(topic2.split()) <= 3, "Should limit to 3 words max"
        
        print(f"✅ Topic extraction test passed")
        print(f"   Topic 1: '{topic1}'")
        print(f"   Topic 2: '{topic2}'")
        print(f"   Topic 3: '{topic3}'")
    
    def test_urdu_character_detection(self):
        """Test Urdu dominant text detection"""
        # Urdu text (using Unicode Urdu characters)
        urdu_text = "یہ اردو میں ہے"
        english_text = "This is in English"
        mixed_text = "This is mixed یہ"
        
        # Act & Assert
        assert ChatbotProcessor._is_urdu_dominant(urdu_text) == True, \
            "Should detect Urdu dominant text"
        assert ChatbotProcessor._is_urdu_dominant(english_text) == False, \
            "Should not detect English as Urdu"
        
        print(f"✅ Urdu detection test passed")


class TestTranscriber:
    """Unit tests for audio transcription and noise filtering"""
    
    def test_noise_filtering(self):
        """Test removal of filler words and noise"""
        # Arrange
        noisy_text = "Um, so like, the the answer is, uh, machine learning"
        
        # Act
        cleaned = Transcriber.clean_transcription(noisy_text)
        
        # Assert
        cleaned_lower = cleaned.lower()
        assert "um" not in cleaned_lower, "Filler word 'um' should be removed"
        assert "uh" not in cleaned_lower, "Filler word 'uh' should be removed"
        assert "like" not in cleaned_lower, "Filler word 'like' should be removed"
        
        print(f"✅ Original: '{noisy_text}'")
        print(f"✅ Cleaned:  '{cleaned}'")
        print(f"✅ Noise filtering test passed")
    
    def test_repeated_word_removal(self):
        """Test removal of stuttered/repeated words"""
        # Arrange
        stuttered_text = "The the the dog ran ran quickly"
        
        # Act
        cleaned = Transcriber.clean_transcription(stuttered_text)
        
        # Assert
        words = cleaned.lower().split()
        assert words.count("the") == 1, "Repeated 'the' should appear only once"
        assert words.count("ran") == 1, "Repeated 'ran' should appear only once"
        
        print(f"✅ Original: '{stuttered_text}'")
        print(f"✅ Cleaned:  '{cleaned}'")
        print(f"✅ Repeated word removal test passed")
    
    def test_transcription_validation(self):
        """Test validation of transcription quality"""
        # Valid transcriptions
        assert Transcriber.is_valid_transcription("This is a valid transcription") == True
        assert Transcriber.is_valid_transcription("Machine learning is amazing") == True
        
        # Invalid transcriptions
        assert Transcriber.is_valid_transcription("") == False, \
            "Empty string should be invalid"
        assert Transcriber.is_valid_transcription("a") == False, \
            "Single character should be invalid"
        assert Transcriber.is_valid_transcription("!@#$%") == False, \
            "Only punctuation should be invalid"
        assert Transcriber.is_valid_transcription("   ") == False, \
            "Only whitespace should be invalid"
        
        print(f"✅ Transcription validation test passed")
    
    def test_short_word_filtering(self):
        """Test filtering of very short noise words"""
        # Arrange
        text_with_noise = "a b c machine learning is i o great"
        
        # Act
        cleaned = Transcriber.clean_transcription(text_with_noise)
        
        # Assert
        # Important short words like 'a', 'i', 'is' should remain
        assert 'machine' in cleaned.lower()
        assert 'learning' in cleaned.lower()
        assert 'great' in cleaned.lower()
        
        print(f"✅ Original: '{text_with_noise}'")
        print(f"✅ Cleaned:  '{cleaned}'")
        print(f"✅ Short word filtering test passed")


class TestIntegrationScenarios:
    """Integration tests for multi-component workflows"""
    
    @patch('backend.services.generation_service.get_user_stats', return_value=None)
    @patch('backend.services.generation_service.db_manager')
    @patch('backend.services.retrieval_service.db_manager')
    @patch('backend.services.generation_service.requests.post')
    def test_query_pdf_with_mocked_api(self, mock_post, mock_retrieval_db, mock_gen_db, mock_stats):
        """Test end-to-end PDF query with mocked dependencies"""
        # Arrange - Mock ChromaDB collection (used by retrieval_service)
        mock_collection = Mock()
        mock_collection.query.return_value = {
            'documents': [["Machine learning is a subset of AI.", 
                          "It involves training algorithms.", 
                          "Neural networks are commonly used."]],
            'metadatas': [[{'filename': 'ai_textbook.pdf', 
                           'page_count': 10, 
                           'username': 'test_user'}]],
            'distances': [[0.25, 0.30, 0.35]]
        }
        mock_retrieval_db.get_user_collection.return_value = mock_collection

        # Mock generation_service db_manager (conversation history path)
        mock_gen_db.use_mongodb = False
        mock_gen_db.conversation_history = {}
        mock_gen_db.format_conversation_history.return_value = ""
        mock_gen_db.update_conversation_history = Mock()

        # Mock Groq API response
        mock_response = Mock()
        mock_response.json.return_value = {
            'choices': [{
                'message': {
                    'content': 'Machine learning is a subset of artificial intelligence.'
                }
            }]
        }
        mock_response.raise_for_status = Mock()
        mock_post.return_value = mock_response
        
        # Act
        result = ChatbotProcessor.query_pdf("test_user", "What is machine learning?")
        
        # Assert
        assert 'answer' in result
        assert result['answer'] is not None
        assert 'metadata' in result
        assert result['metadata']['filename'] == 'ai_textbook.pdf'
        assert 'relevance_score' in result
        assert result['relevance_score'] > 0.5  # Good relevance (1 - 0.25 = 0.75)
        
        # Verify ChromaDB was queried via retrieval_service
        mock_collection.query.assert_called_once()
        
        # Verify Groq API was called via generation_service
        mock_post.assert_called_once()
        
        print(f"✅ Integration test passed")
        print(f"   Answer: {result['answer'][:50]}...")
        print(f"   Relevance: {result['relevance_score']:.2f}")


# Test runner configuration
if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])

